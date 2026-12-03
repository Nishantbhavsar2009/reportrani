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
