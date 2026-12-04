// Rule-based parser: OCR text -> readings per supported test.
// Principles: never guess units from magnitude, never turn bounds (<15) into exact values, never silently
// pick between conflicting readings, and always keep what was rejected visible.
import { ANALYTES, ANALYTE_BY_ID, toCanonical, toCanonicalDetail, normaliseUnit } from './analytes.js';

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
const NUM = String.raw`((?:\d{1,3}(?:,\d{3})+|\d{1,2}(?:,\d{2})+,\d{3})(?:\.\d+)?|\d{1,7}(?:[.,]\d{1,3})?)`;
const EXACT_NUM = new RegExp(`^${NUM}$`);
// Converted values keep 6 decimals: rounding to 3 could move 119.999 g/L (11.9999 g/dL) onto the 12.0 cut-off.
const roundValue = (v) => Math.round(v * 1e6) / 1e6;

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
  // A contradictory oxygen modifier cannot establish an iron assay, even when TSAT is present.
  if (best?.a.id === 'tsat' && /\b(?:oxygen|o2|spo2|sao2)\b/i.test(line.slice(0, best.end))) return null;
  // Test identity is validated on the WHOLE line, not just the matched alias: a modifier before or after the alias
  // can make it a different test ("Non-fasting glucose", "Active Vitamin B12"). These lines are returned as refusals
  // (never null), so they stay visible and the optional semantic matcher cannot re-assign them.
  const refusal = identityRefusal(line, best);
  if (refusal) return { a: null, idx: best ? best.idx : 0, len: 0, end: best ? best.end : 0, refuse: refusal };
  return best;
}

// Fasting-glucose cut-offs (ADA 100/126 mg/dL) apply ONLY to a sample stated to be fasting. Any negation or
// non-fasting context refuses the line; ReportRani applies no random/post-meal glucose rule.
const NOT_FASTING = /\b(?:non|not|un)[-\s]*fast(?:ing|ed)?\b|\brandom\b|\b(?:rbs|rbg|ppbs|ppbg|ppg|pp|gtt|ogtt)\b|\bpost[-\s]*(?:prandial|meal|lunch|breakfast|dinner|food|load)|\bafter\s+(?:food|meal|lunch|breakfast|dinner)|\bglucose\s+(?:tolerance|challenge)|\bcasual\b/i;
// Any glucose/blood-sugar line (excluding HbA1c/glycated haemoglobin and G6PD, which are different tests).
const GLUCOSE_WORD = /\b(?:glucose|sugar|gluc|rbs|rbg|ppbs|ppbg|fbs|fbg|fpg|bsl)\b/i;
const NOT_GLUCOSE_TEST = /glucose[-\s]*6[-\s]*p|g6pd|glyc(?:o)?(?:sylated|ated)|a1c/i;
// Active B12 (holotranscobalamin, "HoloTC") is a different assay from total vitamin B12, with its own lab-specific
// interval. ReportRani has no cited range for it, so it is refused rather than judged against total-B12 bands.
const ACTIVE_B12 = /\bactive\s*(?:vit(?:amin)?\.?\s*)?b[-\s]?12\b|\bb[-\s]?12\s*[-,(]?\s*active\b|holo[-\s]*(?:tc\b|trans[-\s]*cobalamin)|\btrans[-\s]*cobalamin|\bholotc\b/i;
// Every ReportRani range is for blood (serum, plasma or whole blood). The same test measured in urine, CSF or another
// body fluid is a different test with different ranges ("CSF Glucose Fasting", "Urine ferritin"), so it is refused.
// English words, abbreviations and OCR-mangled spellings ("U-Glucose", "Ur.", "Urlne") use word boundaries; Hindi words
// use explicit Devanagari-letter boundaries, because \b only knows ASCII word characters.
const NOT_BLOOD_EN = /\b(?:urine|urinary|urinalysis|ur[il1][nm][ea3c]?|ur\.|u[-.\s]*(?:glu\w*|sugar|prot\w*|alb\w*|ket\w*)|csf|cerebro[-\s]*spinal|pleural|ascitic|ascites|peritoneal|synovial|pericardial|amniotic|stool|faecal|fecal|sweat|saliva|salivary|sputum|semen|fluid)(?![a-z0-9])/i;
const NOT_BLOOD_HI = /(?:^|[^ऀ-ॿ])(?:मूत्र|पेशाब|मल|थूक|बलगम|वीर्य|लार|पसीना|मस्तिष्कमेरु|द्रव|सीएसएफ)(?![ऀ-ॿ])/;
const isNotBlood = (text) => NOT_BLOOD_EN.test(text) || NOT_BLOOD_HI.test(text);
// "Specimen: Urine", "Sample type - CSF", "नमूना: मूत्र" declare the specimen for the following lines.
const SPECIMEN_LINE = /^(?:specimen(?:\s*type)?|sample(?:\s*(?:type|source))?|type\s+of\s+(?:specimen|sample)|material|नमूना(?:\s*का\s*प्रकार)?)\s*[:=-]\s*(.*)$/i;
const BLOOD_SPECIMEN = /\b(?:blood|serum|plasma|edta|whole|venous|capillary|fluoride)\b|रक्त|खून|सीरम|प्लाज़्मा/i;
// A digit-free heading naming a blood panel ends a body-fluid section ("COMPLETE BLOOD COUNT", "BIOCHEMISTRY").
const BLOOD_HEADING = /\b(?:blood|cbc|ha?emogram|ha?ematology|biochemistry|serum|plasma|lipids?|thyroid|iron|vitamins?|diabet\w*|glyc\w*|hormones?|liver|kidney|renal|anaemia|anemia)\b/i;
export const REFUSE_NOT_BLOOD = 'this result is not a blood sample (urine, CSF or another body fluid). ReportRani\'s ranges are only for blood (serum, plasma or whole blood), so it is not interpreted. Compare with the range printed by your lab and ask your doctor';
export const REFUSE_NOT_BLOOD_SECTION = 'this result is not a blood sample: it comes after a urine, CSF or body-fluid specimen line or section heading. ReportRani\'s ranges are only for blood (serum, plasma or whole blood), so it is not interpreted. Compare with the range printed by your lab and ask your doctor';

// Specimen scope set by a line for the lines after it: 'fluid', 'blood' or null (no change).
// Only "Specimen/Sample: ..." lines and digit-free headings set it. Blank lines change nothing, because OCR puts
// blank lines inside tables; parseReport resets the scope at each new OCR pass.
export function specimenScope(line) {
  const decl = SPECIMEN_LINE.exec(line);
  if (decl) return isNotBlood(decl[1]) ? 'fluid' : BLOOD_SPECIMEN.test(decl[1]) ? 'blood' : null;
  // Headings are short and digit-free; a sentence such as a footer note mentioning urine does not start a section.
  if (/\d/.test(line) || line.split(/\s+/).length > 6) return null;
  if (isNotBlood(line)) return 'fluid';
  if (BLOOD_HEADING.test(line)) return 'blood';
  return null;
}

export const REFUSE_NOT_FASTING = 'this glucose result is not stated to be a fasting test (non-fasting, random, post-meal or unspecified). Fasting-glucose cut-offs only apply to a fasting sample, and ReportRani has no rule for other glucose tests, so no prediabetes or diabetes label is given. Ask your doctor, or compare with the range printed by your lab';
export const REFUSE_ACTIVE_B12 = 'active vitamin B12 (holotranscobalamin) is a different test from total vitamin B12, and ReportRani has no cited range for it, so it is not interpreted. Compare with the range printed by your lab and ask your doctor';

function identityRefusal(line, best) {
  const id = best?.a.id;
  const hasDigit = /\d/.test(line.replace(/\bb[-\s]?12\b|\bt[34]\b|\bg6pd\b|glucose[-\s]*6[-\s]*p/gi, ''));
  if ((best || hasDigit) && isNotBlood(line)) return REFUSE_NOT_BLOOD;
  if ((id === 'b12' || (!best && hasDigit)) && ACTIVE_B12.test(line)) return REFUSE_ACTIVE_B12;
  if (id === 'fbs' && NOT_FASTING.test(line)) return REFUSE_NOT_FASTING;
  if (!best && hasDigit && GLUCOSE_WORD.test(line) && !NOT_GLUCOSE_TEST.test(line)) return REFUSE_NOT_FASTING;
  return null;
}

const DESCRIPTOR = /^(l|h|low|high|normal|abnormal|critical|borderline|ultra\s*sensitive|ultrasensitive|sensitive|direct|indirect|calculated|method|ecl|cmia|clia|hplc|ifcc|ngsp|dcct|pcv|cv|total|serum|plasma|blood|edta|fluoride|venous|capillary|automated|cbc|fasting|random|pp)$/i;
const UNIT_TOKEN = /^(?:[xX]\s*)?[A-Za-z0-9%^*.]*(?:\/[A-Za-z0-9^*.]+)?/;

// Reference intervals are separate from the measured value. Never salvage a numeric suffix of a
// malformed interval. Strict/inclusive one-sided bounds are retained for display and comparison only.
function printedField(text) {
  const tail = text.trim().replace(/^(?:reference(?:\s+(?:range|interval))?|ref(?:erence)?\.?\s*range|range)\s*:?\s*/i, '')
    .replace(/\s+(?:[HL]|normal|high|low|\*)$/i, '').trim();
  const bound = /^(<=|>=|[<>≤≥])\s*([\d.,]+)(?=\s|$)(.*)$/.exec(tail);
  const interval = /^(-?[\d.,]+)\s*(?:-|to)\s*([\d.,]+)(?=\s|$)(.*)$/i.exec(tail);
  if (bound) {
    const value = toNum(bound[2]);
    const inclusive = /[=≤≥]/.test(bound[1]);
    const range = !EXACT_NUM.test(bound[2]) ? null : /^[<≤]/.test(bound[1])
      ? { low: null, high: value, highInclusive: inclusive }
      : { low: value, high: null, lowInclusive: inclusive };
    return { range, unitTok: bound[3].trim() };
  }
  if (!interval) return null;
  const low = toNum(interval[1]), high = toNum(interval[2]);
  const valid = EXACT_NUM.test(interval[1]) && EXACT_NUM.test(interval[2]) && low < high;
  return { range: valid ? { low, high } : null, unitTok: interval[3].trim() };
}

// Returns {a, value, unitTok, labRange, line} or {a, line, reject: reason}.
export function extractValue(line, m) {
  let rest = line.slice(m.end);
  // Bracketed/parenthesised text is blanked out (same length, so positions stay valid) but REMEMBERED: it may be an
  // explicit unit ("(g/dL)", "[mmol/L]") or a printed range, and must never be silently discarded.
  const groups = [];
  rest = rest.replace(/[(\[]([^)\]]*)[)\]]?/g, (g, c, idx) => { groups.push({ content: c.trim(), idx }); return ' '.repeat(g.length); });
  rest = rest.replace(/\b(method|ecl|cmia|clia|hplc|calculated|serum|plasma|blood|total)\b[:\s]*/gi, (w) => ' '.repeat(w.length));
  // An unwrapped unit BEFORE the value ("Haemoglobin, g/dL  12.4") is accepted only if it is a known unit of this
  // test; it is remembered like a bracketed unit (so a different unit after the value is still a conflict).
  // Anything else before the value is not a unit we understand, and the line is refused below.
  const pre = /^(\s*,?\s*)((?:[xX]\s*)?[A-Za-z0-9%^*.µ]*(?:\/[A-Za-z0-9^*.µ]+)?)(\s*[:=]?\s*)(?=[\d<>≤≥+-])/.exec(rest);
  if (pre && /[A-Za-z%]/.test(pre[2]) && m.a.units.some((u) => u.re.test(normaliseUnit(pre[2])))) {
    groups.push({ content: pre[2], idx: 0 });
    rest = ' '.repeat(pre[0].length) + rest.slice(pre[0].length);
  }
  // Take the WHOLE first numeric token (with any sign/bound), then validate it completely.
  const vm = /^\s*[:=]?\s*([<>≤≥]=?)?\s*([-+])?\s*([\d.,]+(?:[/:][\d.,]+)*)/.exec(rest);
  if (!vm) return { a: m.a, line, reject: 'no exact measurement at the start of the result field' };
  // Permit one sentence-ending full stop, but never repeated punctuation or fractional tokens.
  const tok = /^\d+(?:[.,]\d+)?\.$/.test(vm[3]) ? vm[3].slice(0, -1) : vm[3];
  if (vm[1]) return { a: m.a, line, reject: `bounded result "${vm[1]}${tok}" is not an exact value` };
  if (vm[2]) return { a: m.a, line, reject: `signed number "${vm[2]}${tok}" (negative or malformed)` };
  if (!EXACT_NUM.test(tok)) return { a: m.a, line, reject: `malformed number "${tok}"` };
  const value = toNum(tok);
  if (!Number.isFinite(value)) return { a: m.a, line, reject: 'unreadable number' };
  // A flag (H/L/*) may follow the value; "L/L" is a unit, not a low flag.
  const after = rest.slice(vm[0].length).replace(/^\s*(?:normal|[HL]|\*|↑|↓)(?![A-Za-z/])\s*/i, '');
  // "265.610^3/uL": digits glued to an exponent cannot be split safely.
  if (/^\s*(?:[+-]|[.,:/]\s*\d)|^\^/.test(after)) return { a: m.a, line, reject: 'measurement has an ambiguous numeric continuation' };
  const tm = UNIT_TOKEN.exec(after.trimStart());
  let unitTok = tm ? tm[0] : '';
  if (!/[A-Za-z%]/.test(unitTok)) unitTok = '';
  // explicit units written in parentheses/brackets, before or after the value
  const ctx = [];
  const ranges = [];
  for (const g of groups) {
    const c = g.content;
    if (!c || DESCRIPTOR.test(c)) continue;
    const post = g.idx >= vm[0].length;
    const field = printedField(c);
    // A range requires complete interval syntax. A digit-leading scientific unit or a second
    // scalar result is never discarded as a range just because it starts with a digit.
    if (field && post) { ranges.push(field); continue; }
    if (!post && m.a.id === 'vitd' && /^25[- ]?OH$/i.test(c)) continue;
    if (!post && m.a._re.some((re) => { const match = re.exec(c); return match && match[0].length === c.length; })) continue;
    if (/^[\d.,]+$/.test(c)) return { a: m.a, line, reject: 'additional measurement in brackets; edit the result field' };
    ctx.push(c);
  }
  const distinct = [...new Set(ctx.map(normaliseUnit))];
  if (distinct.length > 1) return { a: m.a, line, reject: `conflicting units in brackets: ${ctx.join(' / ')}` };
  if (ctx.length) {
    if (unitTok && normaliseUnit(unitTok) !== distinct[0]) return { a: m.a, line, reject: `conflicting units "${unitTok}" and "${ctx[0]}"` };
    if (!unitTok) unitTok = ctx[0];
  }
  const remainder = after.trimStart().slice(tm && /[A-Za-z%]/.test(tm[0]) ? tm[0].length : 0).trim();
  if (remainder && !DESCRIPTOR.test(remainder)) {
    const field = printedField(remainder);
    if (!field) return { a: m.a, line, reject: 'unexplained result fields or additional measurements; edit the text before interpretation' };
    ranges.push(field);
  }
  if (ranges.length > 1) return { a: m.a, line, reject: 'multiple printed intervals or measurements; edit the result field' };
  const field = ranges[0];
  const labUnitTok = field?.unitTok || '';
  if (labUnitTok) {
    const detail = toCanonicalDetail(m.a, 1, labUnitTok);
    if (!detail || detail.alt != null) return { a: m.a, line, reject: `unrecognised or ambiguous printed interval unit "${labUnitTok}"` };
  }
  const labRange = field?.range || null;
  // "1,500": thousands separator (1500) or decimal comma (1.5)? Both are kept; parseReport asks if both are plausible.
  const commaAlt = /^\d{1,3},\d{3}$/.test(tok) ? parseFloat(tok.replace(',', '.')) : null;
  return { a: m.a, value, commaAlt, unitTok, labRange, labUnitTok, line };
}

export function parseLine(rawLine, matcher = matchAnalyte) {
  const line = normaliseLine(rawLine);
  if (line.length < 3 || SKIP_LINE.test(line)) return null;
  const m = matcher(line);
  if (!m) return null;
  if (m.refuse) return { a: null, line, reject: m.refuse };
  return extractValue(line, m);
}

// If the lab's printed range is ~10x or ~100x our typical range on both ends, a decimal point was probably lost.
function scaleSuspect(a, lr) {
  if (!lr || lr.low == null || lr.high == null) return 0;
  for (const f of [10, 100]) {
    for (const r of Object.values(a.ranges)) {
      const hiOk = r.high > 0 && Math.abs(lr.high / r.high / f - 1) < 0.2;
      const loOk = r.low === 0 ? lr.low >= 0 : Math.abs(lr.low / r.low / f - 1) < 0.2;
      if (hiOk && loOk && lr.high > r.high * 3) return f;
    }
  }
  return 0;
}

const LOOKS_LIKE_TEST = /^[A-Za-z%][A-Za-z0-9% .,()/-]{1,40}?\s+[<>]?\d+([.,]\d+)?\s*[A-Za-z%/]/;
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
  let scope = null; // 'fluid' after a non-blood specimen line or section heading, until a blood one
  for (const raw of String(text).split(/\r?\n/)) {
    if (PASS_MARK.test(raw.trim())) { pass++; scope = null; continue; }
    const line = normaliseLine(raw);
    const nextScope = specimenScope(line);
    if (nextScope) { scope = nextScope; continue; }
    if (line.length < 3 || SKIP_LINE.test(line)) continue;
    const m = matcher(line);
    if (!m) {
      if (LOOKS_LIKE_TEST.test(line) && !unmatched.includes(line) && unmatched.length < 15) unmatched.push(line);
      continue;
    }
    // Identity refusals have no analyte id: they are a different test, so they can never be "recovered" by a
    // supported reading of the same id on another line.
    if (m.refuse) { rejected.push({ id: null, line, reason: m.refuse, pass }); continue; }
    // A supported test name after a urine/CSF/body-fluid specimen line or heading is not a blood result.
    if (scope === 'fluid') { rejected.push({ id: null, line, reason: REFUSE_NOT_BLOOD_SECTION, pass }); continue; }
    const hit = extractValue(line, m);
    if (!hit) continue;
    const a = hit.a;
    if (hit.reject) { rejected.push({ id: a.id, line, reason: hit.reject, pass }); continue; }
    const det = toCanonicalDetail(a, hit.value, hit.unitTok);
    const v = det ? det.v : null;
    if (v == null) { rejected.push({ id: a.id, line, reason: `unrecognised unit "${hit.unitTok}"`, pass }); continue; }
    if (!(v >= a.plaus[0] && v <= a.plaus[1])) { rejected.push({ id: a.id, line, reason: `value outside plausible range (${hit.value} ${hit.unitTok || a.unit})`, pass }); continue; }
    const gap = (det.cuts || []).find(([si, canon]) => (hit.value >= si) !== (v >= canon));
    if (gap) { rejected.push({ id: a.id, line, reason: `${hit.value} ${hit.unitTok} is on one side of the published ${gap[0]} ${hit.unitTok} cut-off but converts to ${roundValue(v)} ${a.unit}, on the other side of ${gap[1]} ${a.unit}; not interpreted, ask your doctor or check your lab's own range`, pass }); continue; }
    let labRange = null;
    if (hit.labRange) {
      const lo = hit.labRange.low == null ? null : roundValue(toCanonical(a, hit.labRange.low, hit.labUnitTok || hit.unitTok));
      const hi = hit.labRange.high == null ? null : roundValue(toCanonical(a, hit.labRange.high, hit.labUnitTok || hit.unitTok));
      if ((lo == null || Number.isFinite(lo) && lo >= 0) && (hi == null || Number.isFinite(hi) && hi >= 0)) labRange = { ...hit.labRange, low: lo, high: hi };
    }
    const r3 = roundValue(v);
    if (!cands.has(a.id)) cands.set(a.id, []);
    cands.get(a.id).push({ value: r3, labRange, line, pass });
    if (det.alt != null && det.alt >= a.plaus[0] && det.alt <= a.plaus[1]) {
      // Ambiguous unit (e.g. ug/L vs ug/dL after an OCR drop): offer the alternative so the user confirms.
      cands.get(a.id).push({ value: roundValue(det.alt), labRange: null, line: `${line}  (unit "${hit.unitTok}" is ambiguous; if it was really ${a.unit}: ${roundValue(det.alt)})`, pass });
    }
    if (hit.commaAlt != null) {
      const alt = toCanonical(a, hit.commaAlt, hit.unitTok);
      if (alt != null && alt >= a.plaus[0] && alt <= a.plaus[1]) cands.get(a.id).push({ value: roundValue(alt), labRange: null, line: `${line}  (if the comma is a decimal comma: ${roundValue(alt)})`, pass });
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
      if (f && c.value / f >= a.plaus[0]) list.push({ value: roundValue(c.value / f), labRange: null, line: c.line + `  (if a decimal point was lost: ${roundValue(c.value / f)})`, pass: 0 });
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
