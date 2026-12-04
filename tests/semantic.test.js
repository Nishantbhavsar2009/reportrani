import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFile } from 'node:fs/promises';
import { ANALYTES } from '../src/analytes.js';
import { matchAnalyte, normaliseLine, parseReport } from '../src/parser.js';

const deferred = () => { let resolve, reject; const promise = new Promise((a, b) => { resolve = a; reject = b; }); return { promise, resolve, reject }; };
const flush = async () => { for (let i = 0; i < 10; i++) await Promise.resolve(); };
async function modelHarness({ forceTsat = false } = {}) {
  const catalog = deferred();
  let downloads = 0;
  let embeddings = 0;
  const extractor = async (phrases) => {
    await catalog.promise;
    const isCatalog = embeddings++ === 0;
    return { dims: [phrases.length, 2], data: new Float32Array(phrases.flatMap((phrase) =>
      forceTsat && isCatalog && !/transferrin saturation|iron saturation/i.test(phrase) ? [0, 1] : [1, 0])) };
  };
  const source = (await readFile(new URL('../src/semantic.js', import.meta.url), 'utf8'))
    .replace(/^import .*;$/gm, '').replaceAll('export ', '')
    .replace("import('@huggingface/transformers')", '__load()');
  const context = vm.createContext({ ANALYTES, matchAnalyte, normaliseLine,
    __load: async () => ({ env: {}, pipeline: async () => { downloads++; return extractor; } }),
  });
  vm.runInContext(source + '\nglobalThis.api = { loadModel, buildMatcher };', context);
  return { ...context.api, catalog, downloads: () => downloads };
}

test('concurrent model callers both wait until the catalogue is ready', async () => {
  const m = await modelHarness();
  const a = m.loadModel(); await flush();
  let finished = false;
  const b = m.loadModel().then(() => { finished = true; }); await flush();
  assert.equal(finished, false, 'an extractor alone is not a ready matcher');
  assert.equal(m.downloads(), 1);
  m.catalog.resolve(); await Promise.all([a, b]);
  await m.loadModel();
  assert.equal(m.downloads(), 1);
  const built = await m.buildMatcher('Unknown assay 12 g/dL');
  assert.equal(built.matchedLines.length, 1, 'catalogue available after all loading callers complete');
});

test('catalogue failure is shared and a subsequent attempt can retry', async () => {
  const m = await modelHarness();
  const a = m.loadModel(); await flush();
  const b = m.loadModel();
  const failures = Promise.all([assert.rejects(a, /embedding failed/), assert.rejects(b, /embedding failed/)]);
  m.catalog.reject(new Error('embedding failed')); await failures;
  await assert.rejects(m.loadModel(), /embedding failed/);
  assert.equal(m.downloads(), 2, 'retry starts a fresh pipeline after failed catalogue construction');
});

test('semantic similarity cannot assign oxygen or bare saturation to an iron assay', async () => {
  const m = await modelHarness({ forceTsat: true });
  m.catalog.resolve(); await m.loadModel();
  // Every candidate has cosine similarity 1 with TSAT. This must still be refused
  // for unsupported names: a model score cannot establish the test's identity.
  const negative = ['Oxygen Saturation 98 %', 'O2 Saturation 92 %', 'SpO2 98 %',
    'SaO2 98 %', 'O2 Sat 92 %', 'Oxygen TSAT 98 %', 'Saturation 98 %', '% Saturation 92 %',
    'Serum Saturation 92 %', 'Creatinine 98 %'];
  const built = await m.buildMatcher(negative.join('\n'));
  for (const line of negative) {
    assert.equal(built.matcher(line), null, line);
    assert.equal(parseReport(line, { matcher: built.matcher }).items.length, 0, line);
  }
  assert.equal(built.matchedLines.length, 0);
  // Positive control proves both that the mock favours TSAT and that a clear
  // transferrin context can still use the optional unusual-name path.
  const positive = await m.buildMatcher('Saturation of transferrin 24 %');
  assert.equal(positive.matchedLines.length, 1);
  assert.equal(positive.matcher('Saturation of transferrin 24 %').a.id, 'tsat');
  assert.equal(positive.matcher('Saturation of transferrin 24 %').semantic, 1);
  for (const name of ['Transferrin Saturation', 'Iron Saturation', 'TSAT']) {
    const line = `${name} 24 %`;
    const supported = await m.buildMatcher(line);
    assert.equal(parseReport(line, { matcher: supported.matcher }).items[0]?.id, 'tsat', name);
  }
});

test('semantic similarity cannot restore a refused glucose or active-B12 identity', async () => {
  const m = await modelHarness();
  m.catalog.resolve(); await m.loadModel();
  // The mock scores every phrase as a perfect match, so only the rule-based identity refusal can stop it.
  const lines = ['Non-fasting glucose 130 mg/dL', 'Random blood sugar 130 mg/dL', 'Glucose PP 160 mg/dL',
    'Active Vitamin B12 100 pmol/L', 'Holotranscobalamin 100 pmol/L', 'HoloTC 60 pmol/L'];
  const built = await m.buildMatcher(lines.join('\n'));
  assert.equal(built.matchedLines.length, 0);
  for (const line of lines) {
    const r = parseReport(line, { matcher: built.matcher });
    assert.deepEqual(r.items, [], line);
    assert.equal(r.rejected.length, 1, line);
  }
});

test('semantic similarity cannot restore a urine or body-fluid result as a blood test', async () => {
  const m = await modelHarness();
  m.catalog.resolve(); await m.loadModel();
  const lines = ['Urine Iron Stores Protein 10 ng/mL', 'CSF sugar 60 mg/dL', 'Pleural fluid haem 9 g/dL'];
  const built = await m.buildMatcher(lines.join('\n'));
  assert.equal(built.matchedLines.length, 0);
  for (const line of lines) {
    const r = parseReport(line, { matcher: built.matcher });
    assert.deepEqual(r.items, [], line);
    assert.equal(r.rejected.length, 1, line);
  }
});

test('semantic similarity cannot restore a line under a urine section or Specimen: CSF line', async () => {
  const m = await modelHarness();
  m.catalog.resolve(); await m.loadModel();
  for (const text of ['URINE EXAMINATION\nRed pigment level 9.6 g/dL', 'Specimen: CSF\nRed pigment level 9.6 g/dL']) {
    assert.ok((await m.buildMatcher(text.split('\n')[1])).matchedLines.length === 1, 'control: the mock maps the bare line');
    const built = await m.buildMatcher(text);
    const r = parseReport(text, { matcher: built.matcher });
    assert.deepEqual(r.items, [], text);
  }
});
