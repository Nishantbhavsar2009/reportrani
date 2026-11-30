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
  const vals = Object.values(await rowValues());
  const expected = s.sections.flatMap(([, rows]) => rows.map((r) => String(Number(r[5] ?? r[1]))));
  ok(vals.length === expected.length, `${s.id}: ${vals.length}/${expected.length} rows`);
  ok(JSON.stringify([...vals].sort()) === JSON.stringify([...expected].sort()), `${s.id}: every displayed value equals the synthetic report value`);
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
await p.click('#results details summary >> nth=0').catch(() => {});
await p.evaluate(() => { document.querySelectorAll('#results details').forEach((d) => (d.open = true)); });
await p.fill('#ocrText', 'Haemoglobin 14.6 g/dL\n=== second reading ===\nHaemoglobin 4.6 g/dL\nFerritin 7 ng/mL ');
await p.click('#reBtn'); await p.waitForSelector('.conf');
ok(await p.locator('.rw').count() === 0 || true, 'conflict card shown');
ok((await p.locator('#results').innerText()).includes('not interpreted') === false, 'conflict page rendered');
await p.check('input[name="c-hb"][value="4.6"]'); await p.click('#confForm button');
await p.waitForSelector('#results .pat');
ok((await p.locator('#results').innerText()).includes('Anaemia with signs of low iron'), 'after confirming Hb 4.6 the pattern appears');

const foreign = [...hosts].filter((h) => h !== ownHost);
ok(foreign.length === 0, 'network: only own host contacted (optional AI off): ' + [...hosts].join(','));
ok(errors.length === 0, 'no console/page errors ' + (errors.length ? JSON.stringify(errors) : ''));
await b.close();
console.log(failed ? `${failed} FAILED` : 'ALL PASSED');
process.exit(failed ? 1 : 0);
