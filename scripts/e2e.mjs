// Headless smoke test: node scripts/e2e.mjs <url> [--shots]
import { chromium } from 'playwright';
const url = process.argv[2] || 'http://localhost:4173/';
const shots = process.argv.includes('--shots');
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 1280, height: 900 } });
const p = await ctx.newPage();
const errors = []; const hosts = new Set();
p.on('pageerror', (e) => errors.push(String(e)));
p.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
p.on('request', (r) => hosts.add(new URL(r.url()).host));
await p.goto(url);
await p.click('#tabSample');
const expect = { 'sample-iron': ['Anaemia with signs of low iron', '9.6'], 'sample-thyroid': ['Raised TSH', '8.92'], 'sample-metabolic': ['Anaemia with large red cells', '176'] };
for (const [id, [pat, val]] of Object.entries(expect)) {
  const t0 = Date.now();
  await p.click(`.sample[data-id="${id}"]`);
  await p.waitForSelector('#results .pat', { timeout: 90000 });
  const txt = await p.locator('#results').innerText();
  const n = (await p.locator('.rw').count());
  console.log(id, 'ms=' + (Date.now() - t0), 'rows=' + n, 'pattern?', txt.includes(pat), 'value?', txt.includes(val));
  if (!txt.includes(pat) || !txt.includes(val)) { console.log(txt.slice(0, 1500)); process.exitCode = 1; }
  if (shots && id === 'sample-iron') {
    await p.screenshot({ path: 'screenshots/02-results-top.png' });
    await p.locator('#results').screenshot({ path: 'screenshots/03-results-full.png' });
    await p.click('#langHi'); await p.waitForTimeout(300);
    await p.locator('#results .card').nth(1).screenshot({ path: 'screenshots/04-hindi.png' });
    await p.click('#langEn');
  }
  await p.evaluate(() => { document.getElementById('results').hidden = true; });
}
// manual entry
await p.click('#tabManual');
await p.fill('input[data-id="hb"]', '10.4'); await p.fill('input[data-id="ferritin"]', '9');
await p.click('#manualGo');
await p.waitForSelector('#results .pat');
console.log('manual ok', (await p.locator('#results').innerText()).includes('Anaemia with signs of low iron'));
console.log('external hosts contacted:', [...hosts].join(', '));
console.log('console/page errors:', errors.length ? errors : 'none');
await b.close();
