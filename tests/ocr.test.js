import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFile } from 'node:fs/promises';

const deferred = () => { let resolve, reject; const promise = new Promise((a, b) => { resolve = a; reject = b; }); return { promise, resolve, reject }; };
const flush = async () => { for (let i = 0; i < 30; i++) await Promise.resolve(); };

async function reader() {
  const calls = [], logs = [];
  let logger;
  const worker = { setParameters: async () => {}, recognize: () => {
    const call = deferred(); calls.push(call); return call.promise;
  } };
  const source = (await readFile(new URL('../src/ocr.js', import.meta.url), 'utf8'))
    .replace("import { createWorker } from 'tesseract.js';", '')
    .replaceAll('import.meta.env.BASE_URL', "'/'").replaceAll('export ', '');
  const context = vm.createContext({
    URL, location: { href: 'https://local.invalid/' },
    createWorker: async (_lang, _engine, options) => { logger = options.logger; return worker; },
    createImageBitmap: async () => ({ width: 2, height: 2, close() {} }),
    document: { createElement: () => {
      const canvas = { width: 0, height: 0 };
      canvas.getContext = () => ({ fillRect() {}, drawImage() {}, putImageData() {},
        getImageData: () => ({ data: new Uint8ClampedArray(canvas.width * canvas.height * 4).fill(255) }) });
      return canvas;
    } },
  });
  vm.runInContext(source + '\nglobalThis.read = recognise;', context);
  return { calls, logs, read: (label) => context.read({}, (m) => logs.push([label, m.status])),
    progress: () => logger({ status: 'recognizing text', progress: 0.5 }) };
}

test('OCR serialises complete two-pass jobs and keeps progress with its owner', async () => {
  const r = await reader();
  const a = r.read('A'), b = r.read('B');
  await flush();
  assert.equal(r.calls.length, 1, 'second report must wait for both passes of first');
  r.progress();
  assert.deepEqual(r.logs, [['A', 'recognizing text']]);
  r.calls[0].resolve({ data: { text: 'first A' } }); await flush();
  assert.equal(r.calls.length, 2);
  r.calls[1].resolve({ data: { text: 'second A' } });
  assert.equal(await a, 'first A\n=== second reading ===\nsecond A'); await flush();
  assert.equal(r.calls.length, 3);
  r.progress();
  assert.equal(r.logs.at(-1)[0], 'B');
  r.calls[2].resolve({ data: { text: 'first B' } }); await flush();
  r.calls[3].resolve({ data: { text: 'second B' } }); await b;
  const count = r.logs.length; r.progress();
  assert.equal(r.logs.length, count, 'finished reports release their progress callback');
});

test('a failed OCR job does not poison the next queued report', async () => {
  const r = await reader();
  const a = r.read('A');
  const rejected = assert.rejects(a, /bad image/);
  const b = r.read('B'); await flush();
  r.calls[0].reject(new Error('bad image')); await rejected; await flush();
  assert.equal(r.calls.length, 2);
  r.calls[1].resolve({ data: { text: 'first B' } }); await flush();
  r.calls[2].resolve({ data: { text: 'second B' } });
  assert.equal(await b, 'first B\n=== second reading ===\nsecond B');
});
