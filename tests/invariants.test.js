// Property / invariant suite: "the same lab value written different ways always gives the same interpretation,
// and anything ambiguous is refused, never silently changed".
// A small seeded generator (no dependencies) writes each value in many equivalent textual forms and checks that
// parser + analysis agree on canonical value, status, severity and patterns. Conversion factors below are an
// INDEPENDENT copy (not imported from the app) so a wiring mistake in the app cannot hide itself.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { parseReport, manualItems, REFUSE_NOT_FASTING, REFUSE_ACTIVE_B12 } from '../src/parser.js';
import { ANALYTES, ANALYTE_BY_ID } from '../src/analytes.js';
import { labStatus } from '../src/lab-range.js';
import { analyse, rangeFor } from '../src/analyze.js';

// ---------- tiny seeded PRNG ----------
function mulberry32(seed) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const SEED = 20261202;
const rnd = mulberry32(SEED);
const pick = (arr) => arr[Math.floor(rnd() * arr.length)];

const COUNTS = { identityRefusals: 0, equivalenceForms: 0, equivalenceGroups: 0, crossUnitGroups: 0, refusals: 0, thresholdCases: 0, ambiguityCases: 0 };
after(() => console.log(`INVARIANT CASES (seed ${SEED}): ${JSON.stringify(COUNTS)} total=${Object.values(COUNTS).reduce((s, n) => s + n, 0) - COUNTS.equivalenceGroups - COUNTS.crossUnitGroups}`));

// ---------- independent unit table ----------
const lin = (k) => ({ to: (v) => v * k, from: (v) => v / k });
const SAME = lin(1);
// canon: spellings of the canonical unit (case/spelling variants). conv: other supported units with conversion.
const SPEC = {
  hb: { names: ['Haemoglobin', 'Hemoglobin', 'Hb'], canon: ['g/dL', 'g/dl', 'G/DL', 'gm/dL', 'gm/dl', 'gm%', 'gms%'], conv: [{ units: ['g/L', 'g/l', 'G/L'], ...lin(0.1), dp: 0 }] },
  rbc: { names: ['Total RBC Count', 'RBC'], canon: ['million/uL', 'million/cumm', 'Million/µL', 'mill/cumm', 'x10^6/uL', '10^6/µL', 'x10^12/L', 'M/uL'], conv: [] },
  hct: { names: ['Haematocrit', 'PCV', 'Hematocrit'], canon: ['%', 'percent'], conv: [{ units: ['L/L', 'l/l'], ...lin(100), dp: 3 }] },
  mcv: { names: ['MCV', 'Mean Corpuscular Volume'], canon: ['fL', 'fl', 'FL', 'µm3', 'um3'], conv: [] },
  mch: { names: ['MCH'], canon: ['pg', 'PG', 'Pg'], conv: [] },
  mchc: { names: ['MCHC'], canon: ['g/dL', 'gm/dl', '%'], conv: [{ units: ['g/L'], ...lin(0.1), dp: 0 }] },
  rdw: { names: ['RDW-CV', 'RDW'], canon: ['%', 'percent'], conv: [] },
  wbc: { names: ['Total WBC Count', 'TLC', 'WBC'], canon: ['x10^3/uL', '10^3/µL', 'x10^9/L', 'K/uL', 'thou/uL', '10e3/uL'], conv: [{ units: ['/cumm', 'cells/cumm', '/uL', 'cells/µL', '/mm3', '/cmm'], ...lin(0.001), dp: 0 }] },
  plt: { names: ['Platelet Count', 'Platelets'], canon: ['x10^3/uL', '10^3/µL', 'x10^9/L', 'K/uL'], conv: [{ units: ['/cumm', 'cells/cumm', '/uL', '/mm3'], ...lin(0.001), dp: 0 }, { units: ['lakhs/cumm', 'Lakhs/cumm', 'lakh/cumm', 'lakhs'], ...lin(100), dp: 2 }] },
  ferritin: { names: ['Serum Ferritin', 'Ferritin'], canon: ['ng/mL', 'ng/ml', 'NG/ML', 'ug/L', 'µg/L', 'mcg/L'], conv: [{ units: ['pmol/L', 'PMOL/L'], ...lin(1 / 2.247), dp: 1 }] },
  iron: { names: ['Serum Iron', 'Iron'], canon: ['ug/dL', 'µg/dL', 'mcg/dL', 'ug%'], conv: [{ units: ['umol/L', 'µmol/L'], ...lin(5.585), dp: 1 }] },
  tibc: { names: ['TIBC', 'Total Iron Binding Capacity'], canon: ['ug/dL', 'µg/dL', 'mcg/dL'], conv: [{ units: ['umol/L', 'µmol/L'], ...lin(5.585), dp: 1 }] },
  tsat: { names: ['Transferrin Saturation', 'TSAT'], canon: ['%', 'percent'], conv: [] },
  tsh: { names: ['TSH', 'Thyroid Stimulating Hormone'], canon: ['mIU/L', 'uIU/mL', 'µIU/mL', 'mU/L', 'miu/l'], conv: [] },
  ft4: { names: ['Free T4', 'FT4'], canon: ['ng/dL', 'ng/dl'], conv: [{ units: ['pmol/L'], ...lin(1 / 12.87), dp: 1 }, { units: ['pg/mL', 'ng/L'], ...lin(0.1), dp: 1 }] },
  ft3: { names: ['Free T3', 'FT3'], canon: ['pg/mL', 'ng/L'], conv: [{ units: ['pmol/L'], ...lin(1 / 1.536), dp: 2 }, { units: ['ng/dL'], ...lin(10), dp: 3 }] },
  vitd: { names: ['Vitamin D', '25-OH Vitamin D'], canon: ['ng/mL', 'ug/L'], conv: [{ units: ['nmol/L', 'NMOL/L'], ...lin(1 / 2.496), dp: 1 }] },
  b12: { names: ['Vitamin B12', 'Vit B12'], canon: ['pg/mL', 'ng/L'], conv: [{ units: ['pmol/L'], ...lin(1.355), dp: 0 }] },
  hba1c: { names: ['HbA1c', 'Glycated Haemoglobin'], canon: ['%', 'percent'], conv: [{ units: ['mmol/mol'], to: (v) => v / 10.929 + 2.15, from: (v) => (v - 2.15) * 10.929, dp: 0 }] },
  fbs: { names: ['Fasting Blood Sugar', 'Fasting Glucose', 'FBS', 'Fasting Plasma Glucose', 'FPG', 'Glucose, Fasting'], canon: ['mg/dL', 'mg/dl', 'MG/DL', 'mg%'], conv: [{ units: ['mmol/L', 'mmol/l', 'MMOL/L'], ...lin(18.016), dp: 1 }] },
  chol: { names: ['Total Cholesterol'], canon: ['mg/dL', 'mg/dl', 'mg%'], conv: [{ units: ['mmol/L'], ...lin(38.67), dp: 2 }] },
  ldl: { names: ['LDL Cholesterol', 'LDL'], canon: ['mg/dL', 'mg/dl'], conv: [{ units: ['mmol/L'], ...lin(38.67), dp: 2 }] },
  hdl: { names: ['HDL Cholesterol', 'HDL'], canon: ['mg/dL', 'mg/dl'], conv: [{ units: ['mmol/L'], ...lin(38.67), dp: 2 }] },
  tg: { names: ['Triglycerides', 'TG'], canon: ['mg/dL', 'mg/dl', 'mg%'], conv: [{ units: ['mmol/L'], ...lin(88.57), dp: 2 }] },
};

test('the invariant spec covers every supported analyte', () => {
  assert.deepEqual(Object.keys(SPEC).sort(), ANALYTES.map((a) => a.id).sort());
});

// ---------- number formatting ----------
const fixed = (v, dp) => v.toFixed(dp);
function groupWestern(intStr) { return intStr.replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
function groupIndian(intStr) {
  if (intStr.length <= 3) return intStr;
  const last3 = intStr.slice(-3);
  return intStr.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ',') + ',' + last3;
}
// Equivalent spellings of one number. Decimal comma only where it cannot be read as a thousands separator (<= 2 decimals).
function numberForms(v, dp) {
  const s = fixed(v, dp);
  const [i, d] = s.split('.');
  const forms = new Set([s]);
  if (d && d.length < 3) forms.add(`${i}.${d}0`); // trailing zero (the parser reads at most 3 decimals)
  if (d && d.length <= 2) forms.add(`${i},${d}`); // decimal comma
  if (i.length >= 4) {
    forms.add(groupWestern(i) + (d ? '.' + d : ''));
    forms.add(groupIndian(i) + (d ? '.' + d : ''));
  }
  return [...forms];
}

// ---------- line templates ----------
const SEP = [' ', '  ', '   ', '\t', ': ', ' : ', ':', '  :  ', ' = '];
function lineForms(name, num, unit, range) {
  const sep = () => pick(SEP);
  const r = range ? pick([`  ${range.lo} - ${range.hi}`, `  ${range.lo}-${range.hi}`, `  (${range.lo} - ${range.hi})`, `  [${range.lo} - ${range.hi}]`, `  ${range.lo} to ${range.hi}`]) : '';
  return [
    `${name}${sep()}${num} ${unit}${r}`,
    /^[A-Za-z%µ]/.test(unit) ? `${name}${sep()}${num}${unit}${r}` : `${name}${sep()}${num} ${unit}${r}`, // value glued to the unit
    `${name}${sep()}${num}    ${unit}${r}`,
    `${name}${sep()}${num} (${unit})${r}`,
    `${name}${sep()}${num} [${unit}]${r}`,
    `${name} (${unit})${sep()}${num}${r}`,
    `${name} [${unit}]${sep()}${num}${r}`,
    `${name}, ${unit}${sep()}${num}${r}`,
    `  ${name}${sep()}${num} ${unit}${r}   `,
    `${name.toUpperCase()}${sep()}${num} ${unit}${r}`,
  ];
}

// Thresholds of an analyte across profiles (canonical units), used to keep random values clear of cut-offs.
function thresholdsOf(a) {
  const out = new Set();
  for (const r of Object.values(a.ranges)) for (const k of ['low', 'high', 'alertLow', 'alertHigh']) if (r[k] != null && r[k] > 0) out.add(r[k]);
  if (a.id === 'hb') [7, 8, 9.5, 10, 10.5, 11, 12, 13].forEach((x) => out.add(x));
  return [...out];
}
function randomCanonical(a) {
  const T = thresholdsOf(a);
  const [lo, hi] = a.plaus;
  for (;;) {
    const v = Math.exp(Math.log(Math.max(lo, 0.01) * 1.05) + rnd() * (Math.log(hi * 0.95) - Math.log(Math.max(lo, 0.01) * 1.05)));
    if (T.every((t) => Math.abs(v - t) / t > 0.04)) return v;
  }
}

const PROFILES = [{ sex: 'F', pregnant: false }, { sex: 'M', pregnant: false }, { sex: 'F', pregnant: true, trimester: '2' }];
function interpret(text, profile, id) {
  const res = parseReport(text);
  const item = res.items.find((i) => i.id === id);
  if (!item) return { res, item: null };
  const out = analyse([item], profile);
  const row = out.rows[0];
  return { res, item, status: row.status, severity: row.severity, patterns: out.patterns.map((p) => `${p.id}:${p.level}:${p.title.en}`).sort() };
}
function sig(x, profile) { return JSON.stringify({ p: profile.sex + profile.pregnant, s: x.status, sev: x.severity, pat: x.patterns }); }

const VALUES_PER_ANALYTE = 6;
for (const a of ANALYTES) {
  const spec = SPEC[a.id];
  test(`equivalent forms agree: ${a.id}`, () => {
    for (let k = 0; k < VALUES_PER_ANALYTE; k++) {
      const canonV = randomCanonical(a);
      // Each "unit class" gets its own number: canonical, and each convertible unit (rounded as a lab would print it).
      const classes = [{ units: spec.canon, to: SAME.to, from: SAME.from, dp: Math.min(a.dec + 1, 3), canonical: true }, ...spec.conv];
      const groupValues = [];
      for (const cls of classes) {
        let printed = Number(fixed(cls.from(canonV), cls.dp));
        if (cls.to(printed) < a.plaus[0] || cls.to(printed) > a.plaus[1] || printed <= 0) continue;
        const expected = cls.to(printed);
        const unitPrintedRange = (r) => (r.low > 0
          ? { lo: fixed(cls.from(r.low), cls.dp), hi: fixed(cls.from(r.high), cls.dp) }
          : null);
        const r = a.ranges.F;
        const pr = unitPrintedRange(r);
        const forms = [];
        for (const unit of cls.units) for (const num of numberForms(printed, cls.dp)) {
          const name = pick(spec.names);
          for (const withRange of [false, true]) for (const line of lineForms(name, num, unit, withRange ? pr : null)) forms.push(line);
        }
        let ref = null;
        for (const line of forms) {
          COUNTS.equivalenceForms++;
          for (const profile of PROFILES) {
            const got = interpret(line, profile, a.id);
            assert.ok(got.item, `${a.id}: no reading from ${JSON.stringify(line)}; rejected=${JSON.stringify(got.res.rejected)} conflicts=${JSON.stringify(got.res.conflicts)}`);
            assert.equal(got.res.conflicts.length, 0, `${a.id}: unexpected conflict for ${JSON.stringify(line)}`);
            assert.ok(Math.abs(got.item.value - expected) <= 1e-3 * Math.max(1, Math.abs(expected)), `${a.id}: ${JSON.stringify(line)} -> ${got.item.value}, expected ${expected}`);
          }
          const sigs = PROFILES.map((p) => sig(interpret(line, p, a.id), p)).join('|');
          const value = interpret(line, PROFILES[0], a.id).item.value;
          if (!ref) ref = { line, sigs, value };
          assert.equal(value, ref.value, `${a.id}: same printed value, different canonical value: ${JSON.stringify(ref.line)} vs ${JSON.stringify(line)}`);
          assert.equal(sigs, ref.sigs, `${a.id}: different interpretation: ${JSON.stringify(ref.line)} vs ${JSON.stringify(line)}`);
        }
        COUNTS.equivalenceGroups++;
        groupValues.push({ cls, expected, sigs: ref.sigs, line: ref.line });
      }
      // Cross-unit: the canonical printing and each converted printing describe (almost) the same concentration.
      // Values are kept >= 4% from every cut-off, so the interpretation must be identical.
      for (const g of groupValues.slice(1)) {
        COUNTS.crossUnitGroups++;
        if (thresholdsOf(a).some((t) => Math.abs(g.expected - t) / t < 0.02)) continue; // unit rounding moved it near a cut-off
        assert.equal(g.sigs, groupValues[0].sigs, `${a.id}: ${JSON.stringify(groupValues[0].line)} vs ${JSON.stringify(g.line)}`);
      }
    }
  });
}

test('manual entry of the canonical value gives the same interpretation as text', () => {
  for (const a of ANALYTES) {
    for (let k = 0; k < 3; k++) {
      const v = Number(fixed(randomCanonical(a), Math.min(a.dec + 1, 3)));
      const m = manualItems([{ id: a.id, str: String(v) }]);
      assert.equal(m.errors.length, 0);
      for (const profile of PROFILES) {
        const t = interpret(`${SPEC[a.id].names[0]} ${v} ${SPEC[a.id].canon[0]}`, profile, a.id);
        const out = analyse(m.items, profile);
        COUNTS.equivalenceForms++;
        assert.equal(m.items[0].value, t.item.value);
        assert.equal(out.rows[0].status, t.status);
        assert.deepEqual(out.patterns.map((p) => `${p.id}:${p.level}:${p.title.en}`).sort(), t.patterns);
      }
    }
  }
});

// ---------- refusals ----------
const UNKNOWN_UNITS = ['banana', 'kg', 'mEq/L', 'mg/L', 'IU/mL', 'cells', 'mmol/mol', 'g/mL', 'ug/mL', 'nmol/mL', 'mm/hr', 'U/L'];
function knownFor(a, unit) {
  const spec = SPEC[a.id];
  const norm = (u) => u.toLowerCase().replace(/[\s^*]/g, '').replace(/µ/g, 'u');
  return [...spec.canon, ...spec.conv.flatMap((c) => c.units)].some((u) => norm(u) === norm(unit)) || a.units.some((x) => x.re.test(norm(unit)));
}
function assertRefused(line, id, why) {
  const res = parseReport(line);
  COUNTS.refusals++;
  assert.ok(!res.items.some((i) => i.id === id), `${why}: ${JSON.stringify(line)} was interpreted as ${JSON.stringify(res.items)}`);
  assert.ok(!res.conflicts.some((c) => c.id === id), `${why}: ${JSON.stringify(line)} produced a conversion offer ${JSON.stringify(res.conflicts)}`);
  assert.ok(res.rejected.some((r) => r.id === id), `${why}: ${JSON.stringify(line)} was not listed as refused`);
}

test('unknown units are refused, never converted, in every position and wrapping', () => {
  for (const a of ANALYTES) {
    const spec = SPEC[a.id];
    const v = Number(fixed(randomCanonical(a), 1));
    for (const unit of UNKNOWN_UNITS) {
      if (knownFor(a, unit)) continue;
      for (const line of [`${spec.names[0]} ${v} ${unit}`, `${spec.names[0]} ${v} (${unit})`, `${spec.names[0]} ${v} [${unit}]`,
        `${spec.names[0]} (${unit}) ${v}`, `${spec.names[0]} [${unit}] ${v}`, `${spec.names[0]}: ${v} ${unit}  1 - 2`]) {
        assertRefused(line, a.id, `unknown unit ${unit}`);
      }
    }
  }
});

test('conflicting units are refused, never converted', () => {
  for (const a of ANALYTES) {
    const spec = SPEC[a.id];
    const v = Number(fixed(randomCanonical(a), 1));
    const other = spec.conv.length ? spec.conv[0].units[0] : 'mmol/mol';
    const canon = spec.canon[0];
    if (canon === other) continue;
    for (const line of [`${spec.names[0]} ${v} ${canon} (${other})`, `${spec.names[0]} (${other}) ${v} ${canon}`, `${spec.names[0]} [${canon}] ${v} [${other}]`,
      `${spec.names[0]} ${v} (${canon}) [${other}]`, `${spec.names[0]} ${v} ${other} (${canon})`]) {
      assertRefused(line, a.id, `conflicting ${canon}/${other}`);
    }
  }
});

test('malformed or bounded numbers are refused', () => {
  for (const a of ANALYTES) {
    const spec = SPEC[a.id];
    for (const num of ['12.4.6', '1..2', '-5', '- 5', '+5', '<5', '>5', '≤5', '5/7', '3:4', '5 . 6', '12,4,6.1', '25.610^3', '5^2']) {
      assertRefused(`${spec.names[0]} ${num} ${spec.canon[0]}`, a.id, `malformed ${num}`);
    }
  }
});

// ---------- thresholds ----------
// Every cut-off the app cites: at the cut-off the "at or above" side applies; a hair (0.001) below falls below.
const HAIR = 0.001;
const fmt = (v) => String(Number(v.toFixed(6)));
function statusVia(id, v, profile, unit) {
  const a = ANALYTE_BY_ID[id];
  const line = `${SPEC[id].names[0]} ${fmt(v)} ${unit || SPEC[id].canon[0]}`;
  const t = interpret(line, profile, id);
  return { t, line, a };
}
function checkSide(id, v, profile, expectAbove, sideOf, label) {
  // text path
  const { t, line } = statusVia(id, v, profile);
  COUNTS.thresholdCases++;
  assert.ok(t.item, `${label}: ${line} not read`);
  assert.equal(sideOf(t.status, t), expectAbove, `${label}: ${line} -> ${t.status}`);
  // manual path
  const m = manualItems([{ id, str: fmt(v) }]);
  COUNTS.thresholdCases++;
  assert.equal(m.errors.length, 0, `${label}: manual ${fmt(v)} refused`);
  const out = analyse(m.items, profile);
  assert.equal(sideOf(out.rows[0].status, { severity: out.rows[0].severity, patterns: out.patterns.map((p) => `${p.id}:${p.level}:${p.title.en}`) }), expectAbove, `${label}: manual ${fmt(v)} -> ${out.rows[0].status}`);
}

test('values exactly at every cut-off follow the cited rule; a hair below falls below (text and manual)', () => {
  const profiles = [{ sex: 'F', pregnant: false }, { sex: 'M', pregnant: false }, { sex: 'F', pregnant: true, trimester: '1' }, { sex: 'F', pregnant: true, trimester: '2' }, { sex: 'F', pregnant: true, trimester: '3' }, { sex: 'F', pregnant: true, trimester: '' }];
  const lowSide = (s) => s === 'low' || s === 'borderline-low';
  for (const a of ANALYTES) {
    for (const profile of profiles) {
      if (profile.pregnant && a.id !== 'hb') continue;
      const r = rangeFor(a, profile);
      const label = `${a.id} ${JSON.stringify(profile)}`;
      if (r.low > 0) {
        // "below X" is low: at X is NOT below; a hair below IS.
        checkSide(a.id, r.low, profile, false, lowSide, `${label} low cut-off ${r.low}`);
        checkSide(a.id, r.low - HAIR, profile, true, lowSide, `${label} hair below low cut-off ${r.low}`);
      }
      if (r.alertLow != null) {
        checkSide(a.id, r.alertLow, profile, false, (s) => s === 'low', `${label} alertLow ${r.alertLow}`);
        checkSide(a.id, r.alertLow - HAIR, profile, true, (s) => s === 'low', `${label} hair below alertLow ${r.alertLow}`);
      }
      if (r.exclusiveHigh) {
        // Published "X or above": at X is in the higher band; a hair below is not.
        const highSide = (s) => s === 'high' || s === 'borderline-high';
        checkSide(a.id, r.high, profile, true, highSide, `${label} at-or-above ${r.high}`);
        checkSide(a.id, r.high - HAIR, profile, false, highSide, `${label} hair below ${r.high}`);
        checkSide(a.id, r.alertHigh, profile, true, (s) => s === 'high', `${label} at-or-above ${r.alertHigh}`);
        checkSide(a.id, r.alertHigh - HAIR, profile, false, (s) => s === 'high', `${label} hair below ${r.alertHigh}`);
      } else if (r.high != null && r.high <= a.plaus[1]) {
        // Upper limit of a reference interval is inclusive: at it is normal, a hair above is high.
        checkSide(a.id, r.high, profile, false, (s) => s.includes('high'), `${label} upper limit ${r.high}`);
        checkSide(a.id, r.high + HAIR, profile, true, (s) => s.includes('high'), `${label} hair above ${r.high}`);
      }
    }
  }
});

test('sugar patterns switch exactly at the ADA cut-offs (text and manual), never below them', () => {
  const F = { sex: 'F', pregnant: false };
  const diab = (s, x) => x.patterns.some((p) => p.startsWith('sugar:attention:Blood sugar in the diabetes range'));
  const pre = (s, x) => x.patterns.some((p) => p.startsWith('sugar:'));
  for (const [id, preCut, diabCut] of [['hba1c', 5.7, 6.5], ['fbs', 100, 126]]) {
    checkSide(id, diabCut, F, true, diab, `${id} ${diabCut}`);
    checkSide(id, diabCut - HAIR, F, false, diab, `${id} below ${diabCut}`);
    checkSide(id, preCut, F, true, pre, `${id} ${preCut}`);
    checkSide(id, preCut - HAIR, F, false, pre, `${id} below ${preCut}`);
  }
  for (const [id, cut] of [['chol', 200], ['ldl', 130], ['tg', 150]]) {
    const lip = (s, x) => x.patterns.some((p) => p.startsWith('lipids:'));
    checkSide(id, cut, F, true, lip, `${id} ${cut}`);
    checkSide(id, cut - HAIR, F, false, lip, `${id} below ${cut}`);
  }
});

test('WHO anaemia severity cut-offs: at the cut-off is the milder grade, a hair below the next', () => {
  const cases = [
    [{ sex: 'F', pregnant: false }, [[12, null], [11, 'mild'], [8, 'moderate']]],
    [{ sex: 'M', pregnant: false }, [[13, null], [11, 'mild'], [8, 'moderate']]],
    [{ sex: 'F', pregnant: true, trimester: '1' }, [[11, null], [10, 'mild'], [7, 'moderate']]],
    [{ sex: 'F', pregnant: true, trimester: '2' }, [[10.5, null], [9.5, 'mild'], [7, 'moderate']]],
  ];
  const order = [null, 'mild', 'moderate', 'severe'];
  for (const [profile, cuts] of cases) {
    for (const [cut, gradeAt] of cuts) {
      const below = order[order.indexOf(gradeAt) + 1];
      for (const [v, want] of [[cut, gradeAt], [cut - HAIR, below]]) {
        const { t, line } = statusVia('hb', v, profile);
        COUNTS.thresholdCases++;
        assert.equal(t.severity, want, `${line} ${JSON.stringify(profile)} -> ${t.severity}`);
        const m = manualItems([{ id: 'hb', str: fmt(v) }]);
        COUNTS.thresholdCases++;
        assert.equal(analyse(m.items, profile).rows[0].severity, want, `manual ${fmt(v)} ${JSON.stringify(profile)}`);
      }
    }
  }
});

// Converted units: published SI cut-offs. Where the SI cut-off and the converted conventional cut-off disagree
// (e.g. 5.58 mmol/L is below ADA's 5.6 mmol/L but above 100 mg/dL after conversion), there are two plausible
// readings, so the app must refuse rather than pick one. At or above both, and below both, it must classify.
const SI_CUTS = [
  // [id, unit, published SI cut-off, conventional cut-off, side checker on canonical status]
  ['fbs', 'mmol/L', 5.6, 100, (s) => s.includes('high')],
  ['fbs', 'mmol/L', 7.0, 126, (s) => s === 'high'],
  ['hba1c', 'mmol/mol', 39, 5.7, (s) => s.includes('high')],
  ['hba1c', 'mmol/mol', 48, 6.5, (s) => s === 'high'],
  ['vitd', 'nmol/L', 50, 20, (s) => s !== 'low'],
  ['vitd', 'nmol/L', 75, 30, (s) => s === 'normal' || s.includes('high')],
  ['hb', 'g/L', 120, 12, (s) => s === 'normal'],
  ['hb', 'g/L', 130, 13, (s) => s === 'normal', { sex: 'M', pregnant: false }],
];
test('converted units: at a published SI cut-off the rule applies; between SI and converted cut-offs the value is refused', () => {
  for (const [id, unit, siCut, , above, profile = { sex: 'F', pregnant: false }] of SI_CUTS) {
    for (const [v, expectAbove] of [[siCut, true], [siCut + 0.1, true], [siCut - 0.001, false], [siCut - 0.01, false], [siCut - 0.1, false], [siCut - 0.5, false]]) {
      const line = `${SPEC[id].names[0]} ${fmt(v)} ${unit}`;
      const t = interpret(line, profile, id);
      COUNTS.thresholdCases++;
      if (!t.item) {
        // Refusal is acceptable only where the two cut-offs genuinely disagree, and must be explained.
        assert.ok(t.res.rejected.some((r) => r.id === id && /cut-off/.test(r.reason)), `${line}: missing without a cut-off explanation ${JSON.stringify(t.res.rejected)}`);
        assert.equal(expectAbove, false, `${line}: a value at/above the published SI cut-off must be classified`);
        continue;
      }
      assert.equal(above(t.status), expectAbove, `${line} -> ${t.item.value} ${t.status}`);
    }
  }
});

// ---------- ambiguity ----------
test('a single comma with three digits is ambiguous when both readings are plausible: confirm, never pick', () => {
  // "1,500" is 1500 with a thousands separator, or 1.5 with a decimal comma. Ferritin accepts both magnitudes.
  for (const line of ['Ferritin 1,500 ng/mL', 'Ferritin 2,250 ng/mL', 'Serum Ferritin: 1,200 (ng/mL)']) {
    const res = parseReport(line);
    COUNTS.ambiguityCases++;
    assert.ok(!res.items.some((i) => i.id === 'ferritin'), `${line} silently read as ${JSON.stringify(res.items)}`);
    const c = res.conflicts.find((x) => x.id === 'ferritin');
    assert.ok(c && c.candidates.length === 2, `${line} should offer both readings: ${JSON.stringify(res)}`);
  }
  // Unambiguous: only one reading is plausible, or Indian grouping with two commas, or a decimal point present.
  for (const [line, id, v] of [['Vitamin B12 1,250 pg/mL', 'b12', 1250], ['Platelet Count 1,50,000 /cumm', 'plt', 150], ['Ferritin 1,500.0 ng/mL', 'ferritin', 1500], ['Ferritin 7,5 ng/mL', 'ferritin', 7.5]]) {
    const res = parseReport(line);
    COUNTS.ambiguityCases++;
    assert.equal(res.items.find((i) => i.id === id)?.value, v, line);
  }
});

test('iron/TIBC ug/L stays a confirmation in every wrapping and position', () => {
  for (const name of ['Serum Iron', 'TIBC']) {
    const id = name === 'TIBC' ? 'tibc' : 'iron';
    for (const line of [`${name} 500 ug/L`, `${name} 500 (ug/L)`, `${name} [ug/L] 500`, `${name} (µg/L) 500`, `${name}: 500 UG/L`, `${name}, ug/L 500`]) {
      const res = parseReport(line);
      COUNTS.ambiguityCases++;
      assert.ok(!res.items.some((i) => i.id === id), line);
      assert.deepEqual(res.conflicts.find((c) => c.id === id)?.candidates.map((c) => c.value).sort((x, y) => x - y), [50, 500], line);
    }
  }
});

// Round 4: add adversarial grammar/identity coverage without changing the seeded baseline above.
test('F1: scientific and multiword wrapped units cannot disappear', () => {
  for (const [id, name, value, unit] of [
    ['plt', 'Platelets', 150, '10^6/L'], ['wbc', 'WBC', 7, '10^3/mL'],
    ['fbs', 'Fasting glucose', 20, 'mmol per L'], ['hb', 'Haemoglobin', 12.4, 'banana unit'],
  ]) {
    for (const [left, right] of [['(', ')'], ['[', ']']]) {
      for (const text of [`${name} ${value} ${left}${unit}${right}`, `${name} ${left}${unit}${right} ${value}`,
        `${name} ${value} ${SPEC[id].canon[0]} ${left}${unit}${right}`]) assertRefused(text, id, 'explicit wrapped unit');
    }
  }
});

test('F2: unsupported near-neighbor identities stay unassessed', () => {
  for (const name of ['Oxygen Saturation', 'O2 Saturation', 'SpO2', 'SaO2', 'Oxygen TSAT', 'Saturation', '% Saturation', 'Serum Saturation']) {
    for (const value of [24, 92, 98]) {
      const line = `${name} ${value} %`;
      const r = parseReport(line);
      COUNTS.refusals++;
      assert.equal(r.items.length, 0, line);
      assert.equal(r.conflicts.length, 0, line);
      assert.ok(r.unmatched.includes(line), `unsupported identity must be visible: ${line}`);
    }
  }
});

test('F3: unexplained additional measurements are refused in every order', () => {
  for (const a of ANALYTES) {
    const spec = SPEC[a.id];
    const value = Number(((a.plaus[0] + a.plaus[1]) / 2).toFixed(1));
    const unit = spec.canon[0];
    for (const [first, second] of [[value, value / 2], [value / 2, value]]) {
      for (const suffix of [`${second} ${unit}`, `Previous: ${second} ${unit}`, `(${second} ${unit})`,
        `${second}`, `12 - 15 ${unit} previous ${second} ${unit}`, `12 - 15 ${unit} (${second})`]) {
        assertRefused(`${spec.names[0]} ${first} ${unit} ${suffix}`, a.id, 'additional measurement');
      }
    }
  }
  for (const text of ['Haemoglobin 14.6 g/dL 46 g/L', 'Haemoglobin 46 g/L 14.6 g/dL',
    'Haemoglobin 14.6 g/dL current 4.6 g/dL', 'Haemoglobin 14.6 g/dL (4.6)',
    'Haemoglobin 14.6 g/dL (12 - 15) 4.6 g/dL']) assertRefused(text, 'hb', 'mixed units/history');
});

test('F4: equivalent explicit interval units preserve lab comparison', () => {
  for (const [id, base, mixed, low, high] of [
    ['hb', 'Haemoglobin 12.4 g/dL', '120 - 150 g/L', 12, 15],
    ['iron', 'Iron 100 ug/dL', '10 - 30 umol/L', 55.85, 167.55],
    ['fbs', 'Fasting glucose 108.096 mg/dL', '5 - 7 mmol/L', 90.08, 126.112],
  ]) {
    for (const interval of [mixed, `(${mixed})`, `[${mixed}]`, `Reference: ${mixed}`]) {
      const r = parseReport(`${base} ${interval}`);
      const item = r.items.find((i) => i.id === id);
      COUNTS.equivalenceForms++;
      assert.ok(item, JSON.stringify(r));
      assert.deepEqual(item.labRange, { low, high });
      assert.equal(labStatus(item.value, item.labRange), 'normal', `${base} ${interval}`);
      if (id !== 'fbs') assert.equal(analyse([item], PROFILES[0]).rows[0].labNote, null, `${base} ${interval}`);
    }
  }
  for (const text of ['Haemoglobin 12.4 g/dL (120 - 150 banana unit)',
    'Haemoglobin 12.4 g/dL (120 - 150 mmol/L)']) assertRefused(text, 'hb', 'unknown interval unit');
});

// ---------- test identity (REVIEW5 F1/F2) ----------
// A modifier that changes the test (non-fasting/random/post-meal glucose; active B12 = holotranscobalamin) must never
// borrow the supported test's cut-offs, in any unit, spelling or value, and must stay visibly refused.
const NON_FASTING_NAMES = ['Non-fasting glucose', 'Non fasting blood sugar', 'Non-Fasting Glucose', 'NON FASTING BLOOD SUGAR',
  'Nonfasting glucose', 'Not fasting glucose', 'Random blood sugar', 'Random glucose', 'Glucose random', 'RBS', 'Glucose',
  'Blood sugar', 'Plasma glucose', 'Post prandial blood sugar', 'Glucose PP', 'PPBS', 'Glucose (post-meal)',
  'Glucose fasting (non-fasting sample)', 'Fasting glucose - random', 'Blood Sugar (Random)', 'Unfasted glucose'];
const ACTIVE_B12_NAMES = ['Active Vitamin B12', 'Active B12', 'Active Vit B12', 'ACTIVE VITAMIN B12', 'Holotranscobalamin',
  'Holo-transcobalamin', 'HoloTC', 'Holo TC', 'Vitamin B12 (Active)', 'Vitamin B12, active', 'Serum Active B-12', 'Transcobalamin'];
function assertIdentityRefused(line, id, reason) {
  const res = parseReport(line);
  COUNTS.identityRefusals++;
  assert.deepEqual(res.items, [], `${JSON.stringify(line)} was interpreted as ${JSON.stringify(res.items)}`);
  assert.deepEqual(res.conflicts, [], `${JSON.stringify(line)} produced a confirmation offer`);
  assert.ok(res.rejected.some((r) => r.id === null && r.line && r.reason === reason && !r.recovered), `${JSON.stringify(line)} was not visibly refused: ${JSON.stringify(res.rejected)}`);
  for (const profile of PROFILES) assert.deepEqual(analyse(res.items, profile).patterns.filter((p) => p.id === 'sugar' || p.id === id), [], line);
  // A supported reading of the same id elsewhere must not hide this refusal as "recovered".
  const mixed = parseReport(`${line}\n${SPEC[id].names[0]} ${id === 'fbs' ? 90 : 450} ${SPEC[id].canon[0]}`);
  assert.ok(mixed.rejected.some((r) => r.reason === reason && !r.recovered), `${line}: refusal hidden next to a supported reading`);
}

test('non-fasting, random, post-meal and unspecified glucose never use fasting cut-offs', () => {
  const fbs = ANALYTE_BY_ID.fbs;
  const units = [...SPEC.fbs.canon, ...SPEC.fbs.conv.flatMap((c) => c.units)];
  for (const name of NON_FASTING_NAMES) {
    for (const v of [90, 104, 126, 130, 250, Number(fixed(randomCanonical(fbs), 0))]) {
      for (const unit of units) {
        const num = /mmol/i.test(unit) ? fixed(v / 18.016, 1) : String(v);
        for (const line of [`${name} ${num} ${unit}`, `${name}: ${num} ${unit}  70 - 140`, `${name}  ${num}  ${unit}  H`]) assertIdentityRefused(line, 'fbs', REFUSE_NOT_FASTING);
      }
    }
  }
});

test('active vitamin B12 (holotranscobalamin) is never judged against total-B12 bands', () => {
  const units = [...SPEC.b12.canon, ...SPEC.b12.conv.flatMap((c) => c.units)];
  for (const name of ACTIVE_B12_NAMES) {
    for (const v of [20, 50, 100, 150, 400, 900]) {
      for (const unit of units) {
        for (const line of [`${name} ${v} ${unit}`, `${name}: ${v} ${unit}  25 - 165`, `${name}  ${v}  ${unit}  L`]) assertIdentityRefused(line, 'b12', REFUSE_ACTIVE_B12);
      }
    }
  }
});

test('identity controls: stated fasting glucose and total B12 are still interpreted', () => {
  for (const [line, id, value] of [['Fasting glucose 130 mg/dL', 'fbs', 130], ['Fasting Plasma Glucose 7.5 mmol/L', 'fbs', 135.12],
    ['FPG 126 mg/dL', 'fbs', 126], ['Glucose, Fasting 99 mg/dL', 'fbs', 99], ['Vitamin B12 100 pmol/L', 'b12', 135.5],
    ['Serum Vitamin B12 412 pg/mL', 'b12', 412], ['Cobalamin 250 pg/mL', 'b12', 250], ['HbA1c 6.0 %', 'hba1c', 6]]) {
    const res = parseReport(line);
    assert.deepEqual(res.items.map((i) => [i.id, i.value]), [[id, value]], line);
    assert.deepEqual(res.rejected, [], line);
  }
});
