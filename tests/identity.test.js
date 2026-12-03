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
