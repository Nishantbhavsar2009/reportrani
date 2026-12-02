import test from 'node:test';
import assert from 'node:assert/strict';
import { parseReport, matchAnalyte, manualItems, parseStrictNumber } from '../src/parser.js';
import { SOURCES, ANALYTE_BY_ID } from '../src/analytes.js';
import { analyse, anaemiaSeverity } from '../src/analyze.js';
import { SAMPLES, sampleText } from '../src/samples.js';
import { labStatus, formatLabRange } from '../src/lab-range.js';

const F = { sex: 'F', pregnant: false };
const get = (res, id) => res.items.find((i) => i.id === id);

test('every sample value parses back EXACTLY (id and value), nothing extra, no conflicts', () => {
  for (const s of SAMPLES) {
    const res = parseReport(sampleText(s));
    const expected = {};
    for (const [, rows] of s.sections) for (const [name, v, , , , canon] of rows) expected[matchAnalyte(name).a.id] = Number(canon ?? v);
    const got = Object.fromEntries(res.items.map((i) => [i.id, i.value]));
    assert.deepEqual(got, expected, s.id);
    assert.equal(res.conflicts.length, 0);
    assert.equal(res.rejected.length, 0, JSON.stringify(res.rejected));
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
  assert.equal(get(parseReport('Platelet Count  1,50,000 /cumm'), 'plt').value, 150);
  assert.equal(get(parseReport('Total WBC  7,500 /cumm'), 'wbc').value, 7.5);
  assert.equal(get(parseReport('Haemoglobin  9,6 g/dL'), 'hb').value, 9.6);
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
  assert.equal(r.rejected.length, 1);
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

// ---- Regression tests for independent-review items ----
const only = (txt) => parseReport(txt);
const val = (txt, id) => get(only(txt), id)?.value;

test('M1: explicit units control conversion; magnitude is never used to guess', () => {
  assert.equal(val('Fasting glucose 20 mg/dL', 'fbs'), 20);
  assert.equal(val('Triglycerides 15 mg/dL', 'tg'), 15);
  assert.equal(val('LDL cholesterol 10 mg/dL', 'ldl'), 10);
  assert.equal(only('Haemoglobin 120 g/dL').items.length, 0); // rejected, not silently /10
  assert.equal(only('Haemoglobin 120 g/dL').rejected[0].id, 'hb');
  assert.equal(only('HbA1c 25 %').items.length, 0);
  assert.equal(only('Fasting glucose 5.6 banana').items.length, 0);
  assert.match(only('Fasting glucose 5.6 banana').rejected[0].reason, /unit/);
  assert.equal(only('Haemoglobin 98').items.length, 0); // no unit and implausible: never guessed as g/L
  assert.equal(val('Haemoglobin 9.8', 'hb'), 9.8); // no unit: canonical, plausible
  assert.ok(Math.abs(val('Fasting glucose 5.6 mmol/L', 'fbs') - 100.89) < 0.1);
  assert.ok(Math.abs(val('HbA1c 53 mmol/mol', 'hba1c') - 7.0) < 0.05);
});

test('M2: conflicting readings are flagged in both orders, never silently chosen', () => {
  for (const txt of ['Haemoglobin 14.6 g/dL\nHaemoglobin 4.6 g/dL', 'Haemoglobin 4.6 g/dL\n=== second reading ===\nHaemoglobin 14.6 g/dL']) {
    const r = only(txt);
    assert.equal(r.items.length, 0);
    assert.equal(r.conflicts.length, 1);
    assert.deepEqual(r.conflicts[0].candidates.map((c) => c.value).sort((a, b) => a - b), [4.6, 14.6]);
  }
  assert.equal(only('Haemoglobin 9.6 g/dL\n=== second reading ===\nHaemoglobin 9.6 g/dL').items.length, 1); // agreement
  // missing/rejected in one pass is recovered from the other
  const rec = only('Haemoglobin 1.4 g/dL\n=== second reading ===\nHaemoglobin 11.4 g/dL');
  assert.equal(rec.items[0].value, 11.4);
  assert.equal(rec.rejected[0].recovered, true);
  // user confirmation resolves it
  const res = parseReport('Haemoglobin 14.6 g/dL\nHaemoglobin 4.6 g/dL', { resolved: { hb: 4.6 } });
  assert.equal(res.items[0].value, 4.6);
  assert.equal(res.conflicts.length, 0);
});

test('M3: missing haemoglobin is never described as "not low"', () => {
  const a = analyse(parseReport('Ferritin 7 ng/mL').items, F);
  assert.ok(a.patterns.some((p) => p.id === 'iron-hb-missing'));
  assert.ok(!a.patterns.some((p) => p.id === 'iron-no-anaemia'));
  const txt = JSON.stringify(a.patterns);
  assert.ok(!/not yet low|not below the anaemia/.test(txt));
  assert.match(a.patterns[0].body.en, /No haemoglobin value was provided/);
  const b = analyse(parseReport('Ferritin 7 ng/mL').items, F, { hbIssue: 'unconfirmed' });
  assert.match(b.patterns[0].body.en, /disagreed/);
  const c = analyse(parseReport('Ferritin 7 ng/mL\nHaemoglobin 12.8 g/dL').items, F);
  assert.ok(c.patterns.some((p) => p.id === 'iron-no-anaemia'));
});

test('M4: bounds, negatives and malformed numbers are declined', () => {
  for (const txt of ['Ferritin <15 ng/mL', 'Ferritin > 15 ng/mL', 'Haemoglobin -9.6 g/dL']) {
    const r = only(txt);
    assert.equal(r.items.length, 0, txt);
    assert.equal(r.rejected.length, 1, txt);
  }
  const m = manualItems([{ id: 'hb', str: '10.4' }, { id: 'ferritin', str: '9abc' }, { id: 'tsh', str: '-2' }, { id: 'hba1c', str: '5.9.1' }, { id: 'b12', str: '1e3' }, { id: 'vitd', str: '' }, { id: 'plt', str: '250' }]);
  assert.deepEqual(m.items.map((i) => i.id), ['hb', 'plt']);
  assert.equal(m.errors.length, 4);
  assert.equal(manualItems([{ id: 'hb', str: '120' }]).errors.length, 1); // implausible
  assert.equal(parseStrictNumber('9,6'), 9.6);
  assert.ok(Number.isNaN(parseStrictNumber('9.6x')));
});

test('M6: pregnancy haemoglobin follows WHO 2024 trimester cut-offs', () => {
  const st = (hb, tri) => analyse(parseReport('Haemoglobin ' + hb + ' g/dL').items, { sex: 'F', pregnant: true, trimester: tri }).rows[0].status;
  assert.equal(st(10.7, '2'), 'normal');
  assert.equal(st(10.7, '1'), 'low');
  assert.equal(st(10.7, '3'), 'low');
  assert.equal(st(10.7, ''), 'borderline-low'); // trimester unknown
  assert.equal(st(10.2, ''), 'low');
  assert.equal(st(11.2, ''), 'normal');
  assert.equal(anaemiaSeverity(10.0, { sex: 'F', pregnant: true, trimester: '2' }), 'mild');
  assert.equal(anaemiaSeverity(9.4, { sex: 'F', pregnant: true, trimester: '2' }), 'moderate');
  assert.equal(anaemiaSeverity(10.4, { sex: 'F', pregnant: true, trimester: '1' }), 'mild');
});

test('M6: vitamin D wording is labelled historical and modest', () => {
  const a = analyse(parseReport('Vitamin D 17 ng/mL').items, F);
  const p = a.patterns.find((x) => x.id === 'vitd');
  assert.equal(p.level, 'watch');
  assert.match(p.body.en, /2011/);
  assert.doesNotMatch(JSON.stringify(a.patterns) + JSON.stringify(ANALYTE_BY_ID.vitd.lowT), /very common/);
  assert.match(SOURCES.endocrine_vitd.label, /HISTORICAL/);
});

test('S3: unsupported test-like lines are listed as unmatched, not assessed', () => {
  const r = only('Creatinine   0.8 mg/dL\nSodium  139 mmol/L\nHaemoglobin 12.1 g/dL');
  assert.equal(r.items.length, 1);
  assert.equal(r.unmatched.length, 2);
});

// ---- Round 2 regressions (REVIEW2.md R1-R3) ----
test('R1: a valid unit is never silently replaced by a different unit (ug/L vs ug/dL)', () => {
  for (const [name, id] of [['Serum Iron', 'iron'], ['TIBC', 'tibc']]) {
    const r = only(`${name} 500 ug/L`);
    assert.equal(r.items.length, 0, id + ' must not be accepted as 500 ug/dL');
    assert.equal(r.conflicts.length, 1);
    assert.deepEqual(r.conflicts[0].candidates.map((c) => c.value).sort((a, b) => a - b), [50, 500]);
    const ranged = only(`${name} 500 ug/L 400 - 1500`);
    assert.deepEqual(ranged.conflicts[0].candidates.find((c) => c.value === 50).labRange, { low: 40, high: 150 }, id);
    assert.equal(val(`${name} 50 ug/dL`, id), 50);
  }
  // once confirmed, the chosen value is used
  assert.equal(parseReport('Serum Iron 280 ug/L', { resolved: { iron: 28 } }).items[0].value, 28);
  // equivalent concentrations across supported units agree
  assert.ok(Math.abs(val('Serum Iron 8.95 umol/L', 'iron') - val('Serum Iron 50 ug/dL', 'iron')) < 0.1);
  assert.ok(Math.abs(val('Ferritin 22.47 pmol/L', 'ferritin') - 10) < 0.05);
  assert.ok(Math.abs(val('Free T4 12.87 pmol/L', 'ft4') - 1.0) < 0.01);
  assert.ok(Math.abs(val('Free T4 10 pg/mL', 'ft4') - 1.0) < 0.01);
  assert.ok(Math.abs(val('Vitamin B12 295 pmol/L', 'b12') - 399.7) < 0.5);
});

test('R2: malformed or signed OCR numbers are rejected, never normalised into results', () => {
  for (const txt of ['Haemoglobin - 12.4 g/dL', 'Haemoglobin -  12.4 g/dL', 'Haemoglobin + 12.4 g/dL', 'Haemoglobin 12.4.6 g/dL', 'Ferritin 30.0.7 ng/mL', 'Ferritin 1,2,3 ng/mL', 'TSH 2..1 mIU/L', 'Haemoglobin 12.4.6']) {
    const r = only(txt);
    assert.equal(r.items.length, 0, txt);
    assert.equal(r.conflicts.length, 0, txt);
    assert.equal(r.rejected.length, 1, txt);
  }
  // legitimate shapes still work
  assert.equal(val('Haemoglobin 12.4. Normal', 'hb'), 12.4);
  assert.equal(val('Haemoglobin 12.4 g/dL  12.0 - 15.0', 'hb'), 12.4);
  assert.equal(val('Platelet Count 1,50,000 /cumm', 'plt'), 150);
  // malformed text path never yields a healthy-looking analysis
  assert.equal(analyse(only('Haemoglobin 12.4.6 g/dL').items, F).rows.length, 0);
});

test('R3: unknown trimester never yields a definite "no anaemia" conclusion', () => {
  const run = (tri) => analyse(parseReport('Haemoglobin 10.7 g/dL\nFerritin 7 ng/mL').items, { sex: 'F', pregnant: true, trimester: tri });
  const ids = (tri) => run(tri).patterns.map((p) => p.id);
  assert.ok(ids('').includes('anaemia-undetermined'));
  assert.ok(!ids('').includes('iron-no-anaemia'));
  assert.ok(!/not below the anaemia/.test(JSON.stringify(run('').patterns)));
  assert.match(run('').patterns.find((p) => p.id === 'anaemia-undetermined').title.en, /cannot be assessed/);
  assert.ok(ids('1').includes('iron-anaemia'));
  assert.ok(ids('3').includes('iron-anaemia'));
  assert.ok(!ids('2').includes('iron-anaemia'));
  assert.ok(ids('2').includes('iron-no-anaemia')); // Hb 10.7 is measured and not anaemic in the 2nd trimester; ferritin low
  // Hb alone, unknown trimester
  const solo = analyse(parseReport('Haemoglobin 10.7 g/dL').items, { sex: 'F', pregnant: true, trimester: '' });
  assert.deepEqual(solo.patterns.map((p) => p.id).filter((i) => i !== 'pregnancy'), ['anaemia-undetermined']);
  // not pregnant: unchanged
  assert.ok(analyse(parseReport('Haemoglobin 10.7 g/dL\nFerritin 7 ng/mL').items, F).patterns.some((p) => p.id === 'iron-anaemia'));
  // low Hb with no low iron markers does not claim iron tests are absent
  const unclear = analyse(parseReport('Haemoglobin 9 g/dL\nFerritin 100 ng/mL\nSerum Iron 100 ug/dL').items, F).patterns.find((p) => p.id === 'anaemia-unclear');
  assert.doesNotMatch(unclear.body.en, /does not include enough iron tests/);
});

test('R2 follow-up: complete measurement tokens cannot become numeric prefixes', () => {
  for (const token of ['12..', '12,,', '12.4..', '12.4/6', '12.4:6', '12.4+6', '12.4-15', '12 .4', '12 4', '.9', '1,500,00', '1,23,45']) {
    const r = only(`Haemoglobin ${token} g/dL`);
    assert.equal(r.items.length, 0, token);
    assert.equal(r.rejected.length, 1, token);
  }
  for (const text of ['Haemoglobin N/A 12 - 15 g/dL', 'Haemoglobin not detected 12 - 15 g/dL']) {
    const r = only(text);
    assert.equal(r.items.length, 0, text);
    assert.equal(r.rejected.length, 1, text);
  }
  assert.equal(val('Haemoglobin 12.4. Normal', 'hb'), 12.4);
  assert.equal(val('Haemoglobin 12.4 12 - 15', 'hb'), 12.4, 'unitless value may be followed by a complete range');
  assert.equal(val('Platelet Count 1,50,000 /cumm', 'plt'), 150);
  assert.equal(val('Platelet Count 150,000 /cumm', 'plt'), 150);
});

test('S4: one-sided printed intervals preserve strict/inclusive limits without driving generic badges', () => {
  for (const [op, inclusive] of [['<', false], ['<=', true], ['≤', true]]) {
    const r = only(`Total cholesterol 200 mg/dL ${op}200`);
    assert.deepEqual(get(r, 'chol').labRange, { low: null, high: 200, highInclusive: inclusive });
    const row = analyse(r.items, F).rows[0];
    assert.equal(row.status, 'borderline-high');
    assert.equal(labStatus(row.value, row.labRange), inclusive ? 'normal' : 'high');
    assert.equal(formatLabRange(row.labRange), `${inclusive ? '≤' : '<'} 200`);
  }
  for (const [op, inclusive] of [['>', false], ['>=', true], ['≥', true]]) {
    const r = only(`HDL cholesterol 50 mg/dL ${op}50`);
    assert.deepEqual(get(r, 'hdl').labRange, { low: 50, high: null, lowInclusive: inclusive });
    assert.equal(analyse(r.items, F).rows[0].labNote?.labStatus ?? 'normal', inclusive ? 'normal' : 'low');
    assert.equal(formatLabRange(r.items[0].labRange), `${inclusive ? '≥' : '>'} 50`);
  }
  assert.deepEqual(get(only('Haemoglobin 120 g/L 110 - 150'), 'hb').labRange, { low: 11, high: 15 });
  assert.equal(formatLabRange(get(only('Haemoglobin 120 g/L 110 - 150'), 'hb').labRange), '11 - 15');
  assert.deepEqual(get(only('Haemoglobin 120 g/L >=110'), 'hb').labRange, { low: 11, high: null, lowInclusive: true });
  for (const [op, expected] of [['<=', 'normal'], ['<', 'high'], ['>=', 'normal'], ['>', 'low']]) {
    const row = get(only(`Fasting glucose 5.6 mmol/L ${op}5.6`), 'fbs');
    assert.equal(labStatus(row.value, row.labRange), expected, 'converted bounds and values use identical precision');
  }
  assert.equal(only('Ferritin <15 ng/mL 10 - 200').items.length, 0, 'a bounded result is still refused');
});

test('S4: malformed reference intervals never become valid partial intervals', () => {
  for (const text of ['Haemoglobin 12.4 g/dL 12.0.6 - 15.0', 'Total cholesterol 180 mg/dL <200.5.6', 'Haemoglobin 12.4 g/dL -12 - 15']) {
    const r = only(text);
    assert.equal(r.items.length, 1, text);
    assert.equal(r.items[0].labRange, null, text);
  }
});

// ---- Round 3 regressions (REVIEW3.md N1, N2) ----
test('N1: units in parentheses/brackets are parsed or the value is refused, never discarded', () => {
  const v = (t, id) => parseReport(t).items.find((i) => i.id === id)?.value;
  assert.ok(Math.abs(v('Fasting glucose 20 (mmol/L)', 'fbs') - 360.32) < 0.05);
  assert.equal(v('Fasting glucose 360.32 mg/dL', 'fbs'), 360.32);
  assert.ok(Math.abs(v('Serum Iron 50 [umol/L]', 'iron') - 279.25) < 0.05);
  assert.ok(Math.abs(v('Ferritin (pmol/L) 30', 'ferritin') - 13.351) < 0.01);
  assert.equal(v('Haemoglobin 98 (g/L)', 'hb'), 9.8);
  assert.equal(v('Hb 9.6 (g/dL)', 'hb'), 9.6);
  assert.equal(v('Hb 9.6 [g/dL]', 'hb'), 9.6);
  // wrapped and unwrapped equivalents agree
  for (const [wrapped, plain, id] of [['Fasting glucose 5.6 (mmol/L)', 'Fasting glucose 5.6 mmol/L', 'fbs'], ['Vitamin D 40 [nmol/L]', 'Vitamin D 40 nmol/L', 'vitd'], ['HbA1c 53 (mmol/mol)', 'HbA1c 53 mmol/mol', 'hba1c']]) assert.equal(v(wrapped, id), v(plain, id));
  // unknown or conflicting wrapped units are refused
  for (const t of ['Haemoglobin 12.4 (banana)', 'Haemoglobin 12.4 g/dL (mmol/L)', 'Haemoglobin 12.4 [mg/dL] (g/L)']) {
    const r = parseReport(t);
    assert.equal(r.items.length, 0, t);
    assert.equal(r.rejected.length, 1, t);
  }
  // descriptive/method parentheses and printed ranges in parentheses are not mistaken for units
  assert.equal(v('HbA1c (Glycosylated Hemoglobin) 5.9 %', 'hba1c'), 5.9);
  assert.equal(v('TSH (Ultrasensitive) 8.92 mIU/L', 'tsh'), 8.92);
  assert.equal(v('Hb 9.6 (L) g/dL', 'hb'), 9.6);
  assert.deepEqual(parseReport('Hb 9.6 g/dL (12.0 - 15.0)').items[0].labRange, { low: 12, high: 15 });
});

test('N2: diabetes-range wording uses exact sourced thresholds on continuous values (boundaries below/at/above)', () => {
  const st = (t) => analyse(parseReport(t).items, F);
  const sugar = (t) => st(t).patterns.find((p) => p.id === 'sugar')?.title.en || null;
  const status = (t) => st(t).rows[0].status;
  // HbA1c: <5.7 normal, [5.7,6.5) prediabetes range, >=6.5 diabetes range
  for (const [x, s] of [[5.6, 'normal'], [5.65, 'normal'], [5.69, 'normal'], [5.7, 'borderline-high'], [6.0, 'borderline-high'], [6.45, 'borderline-high'], [6.49, 'borderline-high'], [6.5, 'high'], [6.51, 'high']]) assert.equal(status(`HbA1c ${x} %`), s, 'HbA1c ' + x);
  assert.equal(sugar('HbA1c 6.45 %'), 'Blood sugar in the prediabetes range');
  assert.equal(sugar('HbA1c 6.5 %'), 'Blood sugar in the diabetes range');
  assert.equal(sugar('HbA1c 5.65 %'), null);
  // fasting glucose: <100 normal, [100,126) prediabetes range, >=126 diabetes range
  for (const [x, s] of [[99, 'normal'], [99.5, 'normal'], [100, 'borderline-high'], [125, 'borderline-high'], [125.5, 'borderline-high'], [125.99, 'borderline-high'], [126, 'high'], [126.5, 'high']]) assert.equal(status(`Fasting glucose ${x} mg/dL`), s, 'FBS ' + x);
  assert.equal(sugar('Fasting glucose 125.5 mg/dL'), 'Blood sugar in the prediabetes range');
  assert.equal(sugar('Fasting glucose 126 mg/dL'), 'Blood sugar in the diabetes range');
  assert.equal(sugar('Fasting glucose 99.5 mg/dL'), null);
  // converted units and the manual path agree
  assert.equal(sugar('HbA1c 47 mmol/mol'), 'Blood sugar in the prediabetes range'); // 6.45 %
  assert.equal(sugar('HbA1c 48 mmol/mol'), 'Blood sugar in the diabetes range'); // 6.5 %
  assert.equal(sugar('Fasting glucose 7.0 mmol/L'), 'Blood sugar in the diabetes range'); // 126.1 mg/dL
  assert.equal(sugar('Fasting glucose 6.9 mmol/L'), 'Blood sugar in the prediabetes range'); // 124.3
  const man = (id, s) => analyse(manualItems([{ id, str: s }]).items, F).patterns.find((p) => p.id === 'sugar')?.title.en || null;
  assert.equal(man('hba1c', '6.45'), 'Blood sugar in the prediabetes range');
  assert.equal(man('hba1c', '6.5'), 'Blood sugar in the diabetes range');
  assert.equal(man('fbs', '125.5'), 'Blood sugar in the prediabetes range');
  // lipids use the same published "at or above" cut-offs
  assert.equal(status('Total Cholesterol 199.5 mg/dL'), 'normal');
  assert.equal(status('Total Cholesterol 240 mg/dL'), 'high');
  assert.equal(status('Triglycerides 149.5 mg/dL'), 'normal');
  assert.equal(status('Triglycerides 200 mg/dL'), 'high');
  assert.equal(status('LDL Cholesterol 129.9 mg/dL'), 'normal');
  assert.equal(status('LDL Cholesterol 160 mg/dL'), 'high');
});
