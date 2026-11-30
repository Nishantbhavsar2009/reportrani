// Rule-based parser: OCR text -> list of {id, value, unitRaw, labRange, line}.
import { ANALYTES } from './analytes.js';

const SKIP_LINE = /\b(ratio|non[-\s]?hdl|vldl|uibc|unsaturated|estimated\s+average|eag|mpv|pdw|pct\b|neutrophil|lymphocyte|monocyte|eosinophil|basophil)/i;

export function normaliseLine(raw) {
  return raw
    .replace(/[|¦_]/g, ' ')
    .replace(/[–—−]/g, '-')
    .replace(/µ|μ/g, 'u')
    .replace(/\t/g, ' ')
    .replace(/\s{2,}/g, '  ')
    .trim();
}

function toNum(s) {
  const n = parseFloat(s.replace(',', '.'));
  return Number.isFinite(n) ? n : NaN;
}

// Find which analyte a line is about: earliest match (within first 10 chars), ties -> longest match.
export function matchAnalyte(line) {
  let best = null;
  for (const a of ANALYTES) {
    for (const re of a._re) {
      const m = re.exec(line);
      if (!m) continue;
      const idx = m.index;
      const len = m[0].length;
      if (idx > 10) continue;
      if (!best || idx < best.idx || (idx === best.idx && len > best.len)) best = { a, idx, len, end: idx + len };
    }
  }
  return best;
}

const NUM = String.raw`(\d{1,6}(?:[.,]\d{1,3})?)`;

export function parseLine(rawLine, matcher = matchAnalyte) {
  const line = normaliseLine(rawLine);
  if (line.length < 3 || SKIP_LINE.test(line)) return null;
  const m = matcher(line);
  if (!m) return null;
  return extractValue(line, m);
}

export function extractValue(line, m) {
  let rest = line.slice(m.end);
  rest = rest.replace(/\([^)]*\)?/g, ' ').replace(/\b(method|ecl|cmia|clia|hplc|calculated|serum|plasma|blood|total)\b[:\s]*/gi, ' ');
  const vm = new RegExp(String.raw`(?<![\w.])[<>]?\s*${NUM}`).exec(rest);
  if (!vm) return null;
  const value = toNum(vm[1]);
  if (!Number.isFinite(value)) return null;
  const after = rest.slice(vm.index + vm[0].length);
  const unitRaw = (/^\s*([a-zA-Z%/][a-zA-Z0-9%/^*.\s]{0,18})/.exec(after) || [, ''])[1].trim();
  // printed reference interval: "12.0 - 15.5" or "12.0 to 15.5"
  const rm = new RegExp(String.raw`${NUM}\s*(?:-|to)\s*${NUM}`, 'i').exec(after);
  let labRange = null;
  if (rm) {
    const lo = toNum(rm[1]);
    const hi = toNum(rm[2]);
    if (Number.isFinite(lo) && Number.isFinite(hi) && lo < hi) labRange = { low: lo, high: hi };
  }
  return { a: m.a, value, unitRaw, labRange, line };
}

export function parseReport(text, opts = {}) {
  const matcher = opts.matcher || matchAnalyte;
  const results = new Map();
  const unreadable = [];
  for (const raw of String(text).split(/\r?\n/)) {
    const hit = parseLine(raw, matcher);
    if (!hit) continue;
    const { a } = hit;
    if (results.has(a.id)) continue;
    const v = a.convert(hit.value, hit.unitRaw);
    if (!(v >= a.plaus[0] && v <= a.plaus[1])) {
      unreadable.push({ id: a.id, line: hit.line });
      continue;
    }
    let labRange = null;
    if (hit.labRange) {
      const conv = (x) => a.convert(x, hit.unitRaw);
      const lo = conv(hit.labRange.low);
      const hi = conv(hit.labRange.high);
      // sanity: printed range should bracket plausible values
      if (lo >= a.plaus[0] && hi <= a.plaus[1]) labRange = { low: lo, high: hi };
    }
    results.set(a.id, { id: a.id, value: Math.round(v * 1000) / 1000, labRange, source: hit.line });
  }
  return { items: [...results.values()], unreadable: unreadable.filter((u) => !results.has(u.id)) };
}
