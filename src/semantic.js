// OPTIONAL in-browser semantic matcher (transformers.js + MiniLM sentence embeddings).
// Used only for lines the rule-based matcher could not name, e.g. "Glycated Hb" or "Serum Ferritin Level".
// The model weights are downloaded once from Hugging Face; the report text is never uploaded.
import { ANALYTES } from './analytes.js';
import { matchAnalyte, normaliseLine } from './parser.js';

const SYN = {
  hb: ['blood haemoglobin level', 'hemoglobin concentration'],
  hct: ['packed cell volume', 'hematocrit percentage'],
  ferritin: ['serum ferritin level', 'iron storage protein'],
  iron: ['serum iron level', 'iron in blood'],
  tibc: ['total iron binding capacity', 'iron binding capacity total'],
  tsat: ['transferrin saturation percent', 'iron saturation'],
  tsh: ['thyroid stimulating hormone', 'thyrotropin level'],
  ft4: ['free thyroxine', 'thyroxine free T4'],
  ft3: ['free triiodothyronine', 'triiodothyronine free T3'],
  vitd: ['25 hydroxy vitamin D', 'cholecalciferol level', 'vitamin D total'],
  b12: ['cobalamin level', 'vitamin B12 serum'],
  hba1c: ['glycated haemoglobin', 'glycosylated hemoglobin A1c', 'average blood sugar over 3 months'],
  fbs: ['fasting plasma glucose', 'fasting blood sugar', 'glucose fasting'],
  chol: ['total cholesterol', 'serum cholesterol'],
  ldl: ['low density lipoprotein cholesterol', 'bad cholesterol LDL'],
  hdl: ['high density lipoprotein cholesterol', 'good cholesterol HDL'],
  tg: ['triglycerides', 'serum triglyceride level'],
  plt: ['platelet count', 'thrombocyte count'],
  wbc: ['total leucocyte count', 'white blood cell count'],
  rbc: ['red blood cell count', 'erythrocyte count'],
  mcv: ['mean corpuscular volume', 'average red cell size'],
  mch: ['mean corpuscular haemoglobin'],
  mchc: ['mean corpuscular haemoglobin concentration'],
  rdw: ['red cell distribution width'],
};

let extractor = null;
let catalog = null;
let modelPromise = null;

const dot = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * b[i]; return s; };
const IRON_IDENTITY = /\b(?:iron|transferrin|tsat)\b/i;
const OXYGEN_IDENTITY = /\b(?:oxygen|o2|spo2|sao2)\b/i;
const SATURATION_NAME = /\b(?:saturation|sat)\b/i;

export async function loadModel(onStatus) {
  if (extractor && catalog) return;
  onStatus && onStatus('Downloading small language model (about 25 MB, one time)...');
  if (!modelPromise) {
    modelPromise = (async () => {
      const { pipeline, env } = await import('@huggingface/transformers');
      env.allowLocalModels = false;
      const loaded = await pipeline('feature-extraction', 'Xenova/all-MiniLM-L6-v2', { dtype: 'q8' });
      const phrases = [];
      for (const a of ANALYTES) for (const p of [a.name.en.replace(/\s*\(.*\)/, ''), ...(SYN[a.id] || [])]) phrases.push({ id: a.id, p });
      const out = await loaded(phrases.map((x) => x.p), { pooling: 'mean', normalize: true });
      const dim = out.dims[1];
      catalog = phrases.map((x, i) => ({ id: x.id, v: out.data.slice(i * dim, (i + 1) * dim) }));
      extractor = loaded;
    })();
  }
  try { await modelPromise; }
  catch (error) { modelPromise = null; throw error; }
}

// Returns a matcher usable by parseReport: rule-based first, semantic fallback.
export async function buildMatcher(text, threshold = 0.62) {
  const extra = new Map();
  const cand = [];
  for (const raw of String(text).split(/\r?\n/)) {
    const line = normaliseLine(raw);
    if (line.length < 4 || matchAnalyte(line) || !/\d/.test(line)) continue;
    const m = /^[^A-Za-z]{0,3}([A-Za-z][A-Za-z0-9 ,.\-/()]{3,48}?)(?=\s{2,}|\s[<>]?\d|$)/.exec(line);
    if (m) {
      const phrase = m[1].trim();
      // The optional model must not turn an unsupported oxygen assay or an
      // unspecified saturation into a supported test, even with a high score.
      if (OXYGEN_IDENTITY.test(phrase) || SATURATION_NAME.test(phrase) && !IRON_IDENTITY.test(phrase)) continue;
      cand.push({ line, phrase, end: m[0].length });
    }
  }
  if (cand.length && catalog) {
    const out = await extractor(cand.map((c) => c.phrase), { pooling: 'mean', normalize: true });
    const dim = out.dims[1];
    cand.forEach((c, i) => {
      const v = out.data.slice(i * dim, (i + 1) * dim);
      let best = null;
      for (const k of catalog) { const s = dot(v, k.v); if (!best || s > best.s) best = { s, id: k.id }; }
      if (best && best.s >= threshold && (best.id !== 'tsat' || IRON_IDENTITY.test(c.phrase))) {
        extra.set(c.line, { a: ANALYTES.find((a) => a.id === best.id), idx: 0, len: c.end, end: c.end, semantic: best.s });
      }
    });
  }
  return { matcher: (line) => matchAnalyte(line) || extra.get(line) || null, matchedLines: [...extra.entries()] };
}
