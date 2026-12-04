// Headless smoke test with assertions: node scripts/e2e.mjs <url> [--shots]
// Exits non-zero on any failed assertion, unexpected console/page error, or unexpected network host.
import { chromium } from 'playwright';
import { SAMPLES } from '../src/samples.js';
import { matchAnalyte } from '../src/parser.js';
const url = process.argv[2] || 'http://localhost:4173/';
const shots = process.argv.includes('--shots');
const ownHost = new URL(url).host;
let failed = 0;
const ok = (cond, msg) => { console.log((cond ? 'PASS ' : 'FAIL ') + msg); if (!cond) failed++; };

const b = await chromium.launch();
const p = await (await b.newContext({ viewport: { width: 1280, height: 900 } })).newPage();
const errors = []; const hosts = new Set();
p.on('pageerror', (e) => errors.push(String(e)));
p.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
p.on('request', (r) => { if (!r.url().startsWith('data:') && !r.url().startsWith('blob:')) hosts.add(new URL(r.url()).host); });
await p.goto(url);

const rowValues = async () => Object.fromEntries(await p.$$eval('.rw', (els) => els.map((e) => [e.querySelector('.rw-h b').textContent.trim(), e.querySelector('.val').firstChild.textContent.trim()])));
const patterns = { 'sample-iron': 'Anaemia with signs of low iron', 'sample-thyroid': 'Raised TSH', 'sample-metabolic': 'Anaemia with large red cells' };

await p.click('#tabSample');
for (const s of SAMPLES) {
  await p.click(`.sample[data-id="${s.id}"]`);
  await p.waitForSelector('#results .pat', { timeout: 90000 });
  const got = await rowValues();
  const expected = Object.fromEntries(s.sections.flatMap(([, rows]) => rows.map((r) => [matchAnalyte(r[0]).a.name.en, String(Number(r[5] ?? r[1]))])));
  const sortE = (o) => JSON.stringify(Object.entries(o).sort());
  ok(sortE(got) === sortE(expected), `${s.id}: displayed {analyte: value} map equals the synthetic report exactly (${Object.keys(got).length}/${Object.keys(expected).length})`);
  if (sortE(got) !== sortE(expected)) console.log('  got', sortE(got), '\n  exp', sortE(expected));
  ok(await p.locator('.conf').count() === 0, `${s.id}: no unresolved conflicts`);
  ok((await p.locator('#results').innerText()).includes(patterns[s.id]), `${s.id}: pattern "${patterns[s.id]}"`);
  if (shots && s.id === 'sample-iron') {
    await p.screenshot({ path: 'screenshots/02-results-top.png' });
    await p.locator('#results').screenshot({ path: 'screenshots/03-results-full.png' });
    await p.click('#langHi'); await p.waitForTimeout(300);
    await p.locator('#results .card').nth(1).screenshot({ path: 'screenshots/04-hindi.png' });
    await p.click('#langEn');
  }
  await p.evaluate(() => { document.getElementById('results').hidden = true; });
}

// Hindi: results, manual form labels, sample titles
await p.click('#langHi');
ok((await p.locator('#manualForm .grp').first().innerText()).includes('ब्लड'), 'Hindi manual-form group names');
ok((await p.locator('.sample b').first().innerText()).includes('नमूना'), 'Hindi sample titles');
await p.click('#langEn');

// Manual entry (iron pattern) + invalid entry
await p.click('#tabManual');
await p.fill('input[data-id="hb"]', '10.4'); await p.fill('input[data-id="ferritin"]', '9');
await p.click('#manualGo'); await p.waitForSelector('#results .pat');
ok((await p.locator('#results').innerText()).includes('Anaemia with signs of low iron'), 'manual entry -> iron pattern');
await p.fill('input[data-id="ferritin"]', '9abc'); await p.click('#manualGo');
ok(await p.locator('#results .err').count() > 0 && await p.locator('.rw').count() === 0, 'malformed manual value rejected');
await p.fill('input[data-id="hb"]', ''); await p.fill('input[data-id="ferritin"]', '7'); await p.click('#manualGo');
ok((await p.locator('#results').innerText()).includes('anaemia cannot be assessed without haemoglobin'), 'ferritin alone: Hb not assumed');

// Clear wipes manual fields and profile, then new report is clean
await p.check('#preg'); await p.selectOption('#tri', '2');
await p.fill('input[data-id="hb"]', '10.7'); await p.click('#manualGo');
ok((await rowValues())['Haemoglobin'] === '10.7' && (await p.locator('.rw.st-normal').count()) === 1, 'pregnant 2nd trimester Hb 10.7 normal');
await p.click('#clearBtn');
const left = await p.$$eval('#manualForm input', (els) => els.filter((e) => e.value).length);
ok(left === 0 && !(await p.isChecked('#preg')) && (await p.inputValue('#tri')) === '', 'clear wipes manual fields and pregnancy profile');
await p.click('#tabSample'); await p.click('.sample[data-id="sample-thyroid"]'); await p.waitForSelector('#results .pat');
const v2 = await rowValues();
ok(!('Ferritin (iron stores)' in v2) && v2['TSH (thyroid stimulating hormone)'] === '8.92', 'new report after clear has no leftover values');

// Conflict flow via editable text
await p.evaluate(() => { document.querySelectorAll('#results details').forEach((d) => (d.open = true)); });
await p.fill('#ocrText', 'Haemoglobin 14.6 g/dL\n=== second reading ===\nHaemoglobin 4.6 g/dL\nFerritin 7 ng/mL ');
await p.click('#reBtn'); await p.waitForSelector('.conf');
const rowNames = async () => Object.keys(await rowValues());
ok(await p.locator('.conf').count() === 1, 'conflict card shown');
ok(JSON.stringify(await rowNames()) === JSON.stringify(['Ferritin (iron stores)']), 'unconfirmed Hb has NO interpreted row (only ferritin shown)');
const pageTxt = await p.locator('#results').innerText();
ok(pageTxt.includes('anaemia cannot be assessed without haemoglobin') && !pageTxt.includes('Anaemia with signs of low iron') && !pageTxt.includes('not below the anaemia'), 'no Hb-dependent conclusion while Hb is unconfirmed');
ok(await p.locator('.source-image .srcimg').count() === 1, 'source image available while checking conflicts');
await p.check('input[name="c-hb"][value="other"]');
await p.fill('input[data-other="hb"]', '120'); await p.click('#confForm button');
ok(await p.locator('.conf').count() === 1 && (await p.locator('.err').innerText()).includes('unconfirmed'), 'implausible confirmation remains unconfirmed with corrective feedback');
await p.check('input[name="c-hb"][value="4.6"]'); await p.click('#confForm button');
await p.waitForSelector('#results .pat');
ok((await p.locator('#results').innerText()).includes('Anaemia with signs of low iron') && (await rowValues())['Haemoglobin'] === '4.6', 'after confirming Hb 4.6 the pattern appears and Hb row shows 4.6');

await p.evaluate(() => document.querySelectorAll('#results details').forEach((d) => (d.open = true)));
await p.fill('#ocrText', 'Total cholesterol 200 mg/dL <=200\nHDL cholesterol 50 mg/dL >50'); await p.click('#reBtn');
await p.waitForSelector('#results .rw');
const labText = await p.locator('#results .rows').allTextContents();
ok(labText.join(' ').includes('≤ 200') && labText.join(' ').includes('> 50'), 'one-sided printed ranges preserve their operators');

// Round-4 delivered-path regressions (editable OCR text uses the actual parser and UI).
for (const text of ['Platelets 150 [10^6/L]', 'WBC 7 (10^3/mL)', 'Fasting glucose 20 (mmol per L)',
  'Haemoglobin 12.4 (banana unit)', 'Haemoglobin 14.6 g/dL 4.6 g/dL',
  'Haemoglobin 4.6 g/dL Previous: 146 g/L']) {
  await p.evaluate(() => document.querySelectorAll('#results details').forEach((d) => (d.open = true)));
  await p.fill('#ocrText', text); await p.click('#reBtn');
  ok(await p.locator('.rw').count() === 0 && (await p.locator('#results').innerText()).includes('Lines recognised but NOT used'), `round 4 refuses: ${text}`);
}
// Round-5: a different test that contains a supported alias (non-fasting glucose, active B12) is refused, never interpreted.
// 4 Dec: the same test name in urine/CSF/body fluid is not the blood test.
// ECC review: Hindi specimen words, abbreviated urine markers, and a specimen given on an earlier line or heading.
for (const text of ['Non-fasting glucose 130 mg/dL', 'Non fasting blood sugar 130 mg/dL', 'Active Vitamin B12 100 pmol/L', 'CSF Glucose Fasting 140 mg/dL', 'Urine ferritin 7 ng/mL',
  'मूत्र Glucose Fasting 140 mg/dL', 'U-Glucose Fasting 92 mg/dL', 'URINE EXAMINATION\nGlucose Fasting 140 mg/dL', 'Specimen: CSF\nGlucose Fasting 60 mg/dL']) {
  await p.evaluate(() => document.querySelectorAll('#results details').forEach((d) => (d.open = true)));
  await p.fill('#ocrText', text); await p.click('#reBtn');
  await p.waitForTimeout(300);
  const shown = await p.locator('#results').innerText();
  const valueLine = text.split('\n').pop();
  ok(await p.locator('.rw').count() === 0 && shown.includes('Lines recognised but NOT used') && shown.includes(valueLine) && !/diabetes range|Low or low-normal vitamin B12|signs of low iron|Low blood sugar/.test(shown), `identity refused: ${text.replace('\n', ' / ')}`);
}
for (const text of ['Oxygen Saturation 98 %', 'O2 Saturation 92 %', 'Saturation 24 %']) {
  await p.evaluate(() => document.querySelectorAll('#results details').forEach((d) => (d.open = true)));
  await p.fill('#ocrText', text); await p.click('#reBtn');
  await p.waitForTimeout(300); await p.evaluate(() => document.querySelectorAll('#results details').forEach((d) => (d.open = true)));
  ok(await p.locator('.rw').count() === 0 && (await p.locator('#results').innerText()).includes(text), `unsupported identity stays visible: ${text}`);
}
for (const text of ['Iron 100 ug/dL (10 - 30 umol/L)', 'Haemoglobin 12.4 g/dL (120 - 150 g/L)']) {
  await p.evaluate(() => document.querySelectorAll('#results details').forEach((d) => (d.open = true)));
  await p.fill('#ocrText', text); await p.click('#reBtn');
  ok(await p.locator('.rw').count() === 1 && await p.locator('.lab-note').count() === 0, `interval unit converted without false disagreement: ${text}`);
}

// Rejected-only / unsupported-only / invalid-manual states all keep a working Clear
const clearVisible = async () => await p.locator('#clearTop').isVisible();
await p.evaluate(() => document.querySelectorAll('#results details').forEach((d) => (d.open = true)));
await p.fill('#ocrText', 'Haemoglobin 120 g/dL'); await p.click('#reBtn'); await p.waitForSelector('#results .err');
ok(await clearVisible() && (await p.locator('.rw').count()) === 0, 'rejected-only state: Clear available, nothing interpreted');
ok(await p.locator('.source-image .srcimg').count() === 1, 'source image available for rejected-only results');
await p.evaluate(() => document.querySelectorAll('#results details').forEach((d) => (d.open = true)));
await p.fill('#ocrText', 'Sodium 139 mmol/L'); await p.click('#reBtn'); await p.waitForTimeout(400);
ok(await clearVisible(), 'unsupported-only state: Clear available');
await p.click('#clearTop');
ok(await p.locator('#results').isHidden(), 'Clear from failure state hides results');
await p.click('#tabManual'); await p.fill('input[data-id="hb"]', '9abc'); await p.click('#manualGo');
ok(await clearVisible() && await p.locator('#results .err').count() > 0, 'invalid-manual state: Clear available');
await p.click('#clearTop');
ok((await p.$$eval('#manualForm input', (els) => els.filter((x) => x.value).length)) === 0, 'Clear wipes the invalid manual entry');

// Cancellation: clear during a delayed sample fetch must not bring results back
await p.click('#tabSample');
await p.route('**/samples/sample-iron.png', async (route) => { await new Promise((r) => setTimeout(r, 2500)); route.continue(); });
await p.click('.sample[data-id="sample-iron"]');
await p.click('#clearTop');
await p.waitForTimeout(9000);
ok(await p.locator('#results').isHidden() && await p.locator('.rw').count() === 0 && await p.locator('#status').isHidden(), 'clear during delayed fetch: no results, no status afterwards');
await p.unroute('**/samples/sample-iron.png');
// Cancellation: clear during OCR
await p.click('.sample[data-id="sample-thyroid"]');
await p.waitForTimeout(150);
await p.click('#clearTop');
await p.waitForTimeout(9000);
ok(await p.locator('#results').isHidden() && await p.locator('#status').isHidden() && await p.locator('.err').count() === 0, 'clear during OCR: nothing restored, no stale error');
// A fresh run after cancellations still works
await p.click('.sample[data-id="sample-metabolic"]'); await p.waitForSelector('#results .pat', { timeout: 90000 });
ok((await rowValues())['Vitamin B12'] === '176', 'new sample after cancellations works');

const foreign = [...hosts].filter((h) => h !== ownHost);
ok(foreign.length === 0, 'network: only own host contacted (optional AI off): ' + [...hosts].join(','));
ok(errors.length === 0, 'no console/page errors ' + (errors.length ? JSON.stringify(errors) : ''));
await b.close();
console.log(failed ? `${failed} FAILED` : 'ALL PASSED');
process.exit(failed ? 1 : 0);
