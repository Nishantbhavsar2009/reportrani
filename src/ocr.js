// On-device OCR with tesseract.js. Engine, worker and language data are self-hosted under /tesseract
// (copied from node_modules at build time), so no image or text ever goes to a server or CDN.
import { createWorker } from 'tesseract.js';

let workerPromise = null;
let currentProgress = () => {};
let pending = Promise.resolve();

async function getWorker() {
  if (!workerPromise) {
    const base = new URL(import.meta.env.BASE_URL + 'tesseract/', location.href).href;
    workerPromise = createWorker('eng', 1, {
      workerPath: base + 'worker.min.js',
      corePath: base,
      langPath: base + 'lang',
      gzip: true,
      workerBlobURL: false,
      logger: (m) => currentProgress(m),
    }).then(async (w) => {
      await w.setParameters({ preserve_interword_spaces: '1', tessedit_pageseg_mode: '6' });
      return w;
    });
    workerPromise.catch(() => { workerPromise = null; });
  }
  return workerPromise;
}

// Scale to a good OCR size, grayscale and stretch contrast.
export async function preprocess(blob, binarise = false) {
  const bmp = await createImageBitmap(blob, { imageOrientation: 'from-image' });
  const target = 4000; // large enough that decimal points survive; smaller targets dropped them in testing
  const scale = Math.min(2.5, Math.max(0.4, target / bmp.width));
  const w = Math.round(bmp.width * scale);
  const h = Math.round(bmp.height * scale);
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, w, h);
  ctx.drawImage(bmp, 0, 0, w, h);
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  let min = 255, max = 0;
  for (let i = 0; i < d.length; i += 4) {
    const g = (d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114) | 0;
    d[i] = d[i + 1] = d[i + 2] = g;
    if (g < min) min = g;
    if (g > max) max = g;
  }
  const span = Math.max(40, max - min);
  for (let i = 0; i < d.length; i += 4) {
    const v = Math.max(0, Math.min(255, ((d[i] - min) * 255) / span));
    d[i] = d[i + 1] = d[i + 2] = v;
  }
  if (binarise) adaptiveThreshold(d, w, h);
  ctx.putImageData(img, 0, 0);
  return c;
}

// Local-mean (adaptive) thresholding via an integral image: robust to shadows and uneven lighting.
function adaptiveThreshold(d, w, h) {
  const win = Math.max(15, Math.round(w / 24));
  const I = new Float64Array((w + 1) * (h + 1));
  for (let y = 0; y < h; y++) {
    let row = 0;
    for (let x = 0; x < w; x++) { row += d[(y * w + x) * 4]; I[(y + 1) * (w + 1) + x + 1] = I[y * (w + 1) + x + 1] + row; }
  }
  const out = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    const y0 = Math.max(0, y - win), y1 = Math.min(h, y + win + 1);
    for (let x = 0; x < w; x++) {
      const x0 = Math.max(0, x - win), x1 = Math.min(w, x + win + 1);
      const sum = I[y1 * (w + 1) + x1] - I[y0 * (w + 1) + x1] - I[y1 * (w + 1) + x0] + I[y0 * (w + 1) + x0];
      const mean = sum / ((x1 - x0) * (y1 - y0));
      out[y * w + x] = d[(y * w + x) * 4] < mean * 0.85 ? 0 : 255;
    }
  }
  for (let i = 0; i < out.length; i++) { const v = out[i]; d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = v; }
}

// Two passes (contrast-stretched grayscale, then locally-thresholded black/white) and the texts are joined.
// Missing reads may be recovered; disagreeing values require confirmation in the parser.
// One shared worker handles one complete report at a time, including both preprocessing passes.
export function recognise(blob, onProgress) {
  const result = pending.then(async () => {
    currentProgress = (m) => onProgress && onProgress(m);
    try {
      const w = await getWorker();
      const a = await w.recognize(await preprocess(blob, false));
      const b = await w.recognize(await preprocess(blob, true));
      return a.data.text + '\n=== second reading ===\n' + b.data.text;
    } finally {
      currentProgress = () => {};
    }
  });
  pending = result.catch(() => {}); // a failed report must not block the next queued report
  return result;
}
