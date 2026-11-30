// Copies the OCR engine (wasm), worker and English language data into public/tesseract
// so the app never has to fetch anything from a CDN: OCR is fully self-hosted.
import { cpSync, mkdirSync, existsSync } from 'node:fs';
const out = 'public/tesseract';
mkdirSync(out + '/lang', { recursive: true });
for (const f of ['tesseract-core-lstm.wasm.js', 'tesseract-core-simd-lstm.wasm.js', 'tesseract-core-relaxedsimd-lstm.wasm.js'])
  cpSync('node_modules/tesseract.js-core/' + f, `${out}/${f}`);
cpSync('node_modules/tesseract.js/dist/worker.min.js', `${out}/worker.min.js`);
cpSync('node_modules/@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz', `${out}/lang/eng.traineddata.gz`);
if (!existsSync(`${out}/lang/eng.traineddata.gz`)) throw new Error('language data missing');
console.log('tesseract assets copied');
