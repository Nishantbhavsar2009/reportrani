// Rule-based parser: OCR text -> readings per supported test.
// Principles: never guess units from magnitude, never turn bounds (<15) into exact values, never silently
// pick between conflicting readings, and always keep what was rejected visible.
import { ANALYTES, ANALYTE_BY_ID, toCanonical, toCanonicalDetail } from './analytes.js';

const SKIP_LINE = /\b(ratio|non[-\s]?hdl|vldl|uibc|unsaturated|estimated\s+average|eag|mpv|pdw|pct\b|neutrophil|lymphocyte|monocyte|eosinophil|basophil)/i;
export const PASS_MARK = /^={3}/;

export function normaliseLine(raw) {
  return raw
    .replace(/[|¦_]/g, ' ')
    .replace(/[–—−]/g, '-')
    .replace(/µ|μ/g, 'u')
    .replace(/\t/g, ' ')
    .replace(/\s{2,}/g, '  ')
    .trim();
}

// Number syntax: plain, decimal comma (5,6), thousands separators incl. Indian grouping (1,50,000 / 150,000).
const NUM = String.raw`(\d{1,3}(?:,\d{2,3})+(?:\.\d+)?|\d{1,6}(?:[.,]\d{1,3})?)`;

export function toNum(s) {
  const commas = (s.match(/,/g) || []).length;
  if (commas > 1) return parseFloat(s.replace(/,/g, ''));
  if (commas === 1) {
    const [, after] = s.split(',');
    if (/\./.test(after)) return parseFloat(s.replace(/,/g, '')); // 1,500.5
    if (after.length === 3) return parseFloat(s.replace(',', '')); // 1,500 (thousands)
    return parseFloat(s.replace(',', '.')); // 5,6 or 9,60 (decimal comma)
  }
  return parseFloat(s);
}

// Strict validation for typed values: whole string must be a plain non-negative number.
export function parseStrictNumber(str) {
  const s = String(str).trim();
  if (!/^\d{1,6}([.,]\d{1,4})?$/.test(s)) return NaN;
  return parseFloat(s.replace(',', '.'));
}

// Which analyte is this line about: earliest match (within first 10 chars), ties -> longest match.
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

const UNIT_TOKEN = /^(?:[xX]\s*)?[A-Za-z0-9%^*.]*(?:\/[A-Za-z0-9^*.]+)?/;

// Returns {a, value, unitTok, labRange, line} or {a, line, reject: reason}.
export function extractValue(line, m) {
  let rest = line.slice(m.end);
  rest = rest.replace(/\([^)]*\)?/g, ' ').replace(/\b(method|ecl|cmia|clia|hplc|calculated|serum|plasma|blood|total)\b[:\s]*/gi, ' ');
  // Take the WHOLE first numeric token (with any sign/bound), then validate it completely.
  const vm = /(?<![\w.])([<>≤≥]=?)?\s*([-+])?\s*(\d[\d.,]*)/.exec(rest);
  if (!vm) return null;
  const tok = vm[3].replace(/[.,]+$/, ''); // a trailing full stop is punctuation, not part of the number
  if (vm[1]) return { a: m.a, line, reject: `bounded result "${vm[1]}${tok}" is not an exact value` };
  if (vm[2]) return { a: m.a, line, reject: `signed number "${vm[2]}${tok}" (negative or malformed)` };
  if (!new RegExp(`^${NUM}$`).test(tok)) return { a: m.a, line, reject: `malformed number "${tok}"` };
  const value = toNum(tok);
  if (!Number.isFinite(value)) return { a: m.a, line, reject: 'unreadable number' };
  let after = rest.slice(vm.index + vm[0].length - (vm[3].length - tok.length)).replace(/^\s*(?:[HL]|\*|↑|↓)(?![A-Za-z])\s*/, '');
  const tm = UNIT_TOKEN.exec(after.trimStart());
  let unitTok = tm ? tm[0] : '';
  if (!/[A-Za-z%]/.test(unitTok)) unitTok = '';
  // printed reference interval: "12.0 - 15.5" or "12.0 to 15.5" (one-sided intervals are not parsed)
  const rm = new RegExp(String.raw`${NUM}\s*(?:-|to)\s*${NUM}`, 'i').exec(after);
  let labRange = null;
  if (rm) {
    const lo = toNum(rm[1]);
    const hi = toNum(rm[2]);
    if (Number.isFinite(lo) && Number.isFinite(hi) && lo < hi) labRange = { low: lo, high: hi };
  }
  return { a: m.a, value, unitTok, labRange, line };
}

export function parseLine(rawLine, matcher = matchAnalyte) {
  const line = normaliseLine(rawLine);
  if (line.length < 3 || SKIP_LINE.test(line)) return null;
  const m = matcher(line);
  if (!m) return null;
  return extractValue(line, m);
}

// If the lab's printed range is ~10x or ~100x our typical range on both ends, a decimal point was probably lost.
function scaleSuspect(a, lr) {
  if (!lr) return 0;
  for (const f of [10, 100]) {
    for (const r of Object.values(a.ranges)) {
      const hiOk = r.high > 0 && Math.abs(lr.high / r.high / f - 1) < 0.2;
      const loOk = r.low === 0 ? lr.low >= 0 : Math.abs(lr.low / r.low / f - 1) < 0.2;
      if (hiOk && loOk && lr.high > r.high * 3) return f;
    }
  }
  return 0;
}

const LOOKS_LIKE_TEST = /^[A-Za-z][A-Za-z .,()/-]{3,40}?\s+[<>]?\d+([.,]\d+)?\s*[A-Za-z%/]/;
const same = (x, y) => Math.abs(x - y) < 1e-6 * Math.max(1, Math.abs(x));

/**
 * @returns {{items, conflicts, rejected, unmatched}}
 *  items: one confirmed reading per test (all readings agreed, or the user resolved a conflict)
 *  conflicts: tests with disagreeing plausible readings: need user confirmation before interpretation
 *  rejected: lines recognised as a test but refused (implausible, unknown unit, bound, malformed)
 *  unmatched: lines that look like "name value unit" but are not one of the supported tests
 */
export function parseReport(text, opts = {}) {
  const matcher = opts.matcher || matchAnalyte;
  const resolved = opts.resolved || {};
  const cands = new Map(); // id -> [{value, labRange, line, pass}]
  const rejected = [];
  const unmatched = [];
  let pass = 1;
  for (const raw of String(text).split(/\r?\n/)) {
    if (PASS_MARK.test(raw.trim())) { pass++; continue; }
    const line = normaliseLine(raw);
    if (line.length < 3 || SKIP_LINE.test(line)) continue;
    const m = matcher(line);
    if (!m) {
      if (LOOKS_LIKE_TEST.test(line) && !unmatched.includes(line) && unmatched.length < 15) unmatched.push(line);
      continue;
    }
    const hit = extractValue(line, m);
    if (!hit) continue;
    const a = hit.a;
    if (hit.reject) { rejected.push({ id: a.id, line, reason: hit.reject, pass }); continue; }
    const det = toCanonicalDetail(a, hit.value, hit.unitTok);
    const v = det ? det.v : null;
    if (v == null) { rejected.push({ id: a.id, line, reason: `unrecognised unit "${hit.unitTok}"`, pass }); continue; }
    if (!(v >= a.plaus[0] && v <= a.plaus[1])) { rejected.push({ id: a.id, line, reason: `value outside plausible range (${hit.value} ${hit.unitTok || a.unit})`, pass }); continue; }
    let labRange = null;
    if (hit.labRange) {
      const lo = toCanonical(a, hit.labRange.low, hit.unitTok);
      const hi = toCanonical(a, hit.labRange.high, hit.unitTok);
      if (lo != null && hi != null && lo >= a.plaus[0] && hi <= a.plaus[1]) labRange = { low: lo, high: hi };
    }
    const r3 = Math.round(v * 1000) / 1000;
    if (!cands.has(a.id)) cands.set(a.id, []);
    cands.get(a.id).push({ value: r3, labRange, line, pass });
    if (det.alt != null && det.alt >= a.plaus[0] && det.alt <= a.plaus[1]) {
      // Ambiguous unit (e.g. ug/L vs ug/dL after an OCR drop): offer the alternative so the user confirms.
      cands.get(a.id).push({ value: Math.round(det.alt * 1000) / 1000, labRange: null, line: `${line}  (unit "${hit.unitTok}" is ambiguous; if it was really ${a.unit}: ${Math.round(det.alt * 1000) / 1000})`, pass });
    }
  }
  const items = [];
  const conflicts = [];
  for (const [id, list] of cands) {
    const a = ANALYTE_BY_ID[id];
    // A lost decimal point shows up as a printed reference range ~10x/100x our typical range: add the
    // alternative reading so the user is asked to confirm (nothing is silently repaired).
    for (const c of [...list]) {
      const f = scaleSuspect(a, c.labRange);
      if (f && c.value / f >= a.plaus[0]) list.push({ value: Math.round((c.value / f) * 1000) / 1000, labRange: null, line: c.line + `  (if a decimal point was lost: ${Math.round((c.value / f) * 1000) / 1000})`, pass: 0 });
    }
    if (id in resolved && Number.isFinite(resolved[id]) && resolved[id] >= a.plaus[0] && resolved[id] <= a.plaus[1]) {
      items.push({ id, value: resolved[id], labRange: null, source: 'confirmed by you', readings: list });
      continue;
    }
    const distinct = [];
    for (const c of list) if (!distinct.some((d) => same(d.value, c.value))) distinct.push(c);
    if (distinct.length > 1) conflicts.push({ id, candidates: distinct });
    else items.push({ id, value: distinct[0].value, labRange: distinct[0].labRange, source: distinct[0].line, readings: list });
  }
  const done = new Set([...items.map((i) => i.id), ...conflicts.map((c) => c.id)]);
  return { items, conflicts, rejected: rejected.map((r) => ({ ...r, recovered: done.has(r.id) })), unmatched };
}

// Typed (manual) values: validated strictly against the displayed canonical unit, no text round-trip.
export function manualItems(entries) {
  const items = [];
  const errors = [];
  for (const { id, str } of entries) {
    if (str == null || String(str).trim() === '') continue;
    const a = ANALYTE_BY_ID[id];
    const v = parseStrictNumber(str);
    if (!Number.isFinite(v)) { errors.push({ id, str, reason: 'enter a plain positive number (digits and one decimal point only)' }); continue; }
    if (!(v >= a.plaus[0] && v <= a.plaus[1])) { errors.push({ id, str, reason: `outside the plausible range ${a.plaus[0]} to ${a.plaus[1]} ${a.unit}` }); continue; }
    items.push({ id, value: v, labRange: null, source: 'typed by you', readings: [] });
  }
  return { items, errors };
}
