import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFile } from 'node:fs/promises';
import { ANALYTES } from '../src/analytes.js';
import { matchAnalyte, normaliseLine } from '../src/parser.js';

const deferred = () => { let resolve, reject; const promise = new Promise((a, b) => { resolve = a; reject = b; }); return { promise, resolve, reject }; };
const flush = async () => { for (let i = 0; i < 10; i++) await Promise.resolve(); };
async function modelHarness() {
  const catalog = deferred();
  let downloads = 0;
  const extractor = async (phrases) => {
    await catalog.promise;
    return { dims: [phrases.length, 2], data: new Float32Array(phrases.flatMap(() => [1, 0])) };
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
