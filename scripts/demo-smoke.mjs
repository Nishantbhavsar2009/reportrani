// Judge-path smoke check: one tap on the hero demo button must produce the iron pattern and doctor questions.
// Also checks keyboard tab navigation and saves desktop/mobile screenshots of the first screen and results.
// Usage: node scripts/demo-smoke.mjs [url] [--shots]
import { chromium } from 'playwright';
const url = process.argv[2] || 'http://localhost:4173/';
const shots = process.argv.includes('--shots');
let failed = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) failed++; };
const b = await chromium.launch();
for (const [name, vp] of [['desktop', { width: 1280, height: 860 }], ['mobile', { width: 390, height: 844 }]]) {
  const p = await b.newPage({ viewport: vp, deviceScaleFactor: name === 'mobile' ? 2 : 1 });
  const errors = []; p.on('pageerror', (e) => errors.push(String(e))); p.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await p.goto(url, { waitUntil: 'load' });
  const btn = p.locator('#demoBtn');
  ok(await btn.isVisible(), `${name}: demo button visible`);
  const box = await btn.boundingBox();
  ok(box && box.y + box.height <= vp.height, `${name}: demo button is above the fold (y=${Math.round(box?.y)})`);
  ok((await p.locator('.how li').count()) === 3, `${name}: how-the-AI-works steps shown`);
  if (shots) await p.screenshot({ path: `screenshots/00-first-screen-${name}.png` });
  const t0 = Date.now();
  await btn.click();
  await p.waitForSelector('#results .pat', { timeout: 120000 });
  const secs = ((Date.now() - t0) / 1000).toFixed(1);
  console.log(`INFO ${name}: demo tap -> pattern shown in ${secs}s on this machine against ${url} (headless desktop Chromium; not a phone measurement)`);
  ok((await p.locator('#results .pat h3').first().innerText()).includes('Anaemia with signs of low iron'), `${name}: iron pattern shown`);
  ok((await p.locator('#questions + ol li').count()) > 0, `${name}: doctor questions shown`);
  const verification = p.locator('.verify-values');
  ok(await verification.isVisible(), `${name}: accepted values are ready to verify`);
  const checkedValues = await verification.innerText();
  ok(checkedValues.includes('9.6 g/dL') && checkedValues.includes('7 ng/mL'), `${name}: actual Hb and ferritin values and units shown before interpretation`);
  ok((await verification.locator('.verify-value').count()) === 2, `${name}: two key values without invented missing readings`);
  ok(await verification.locator('.source-image').evaluate((el) => el.open), `${name}: source image comparison open`);
  ok((await p.locator('#results .srcimg').count()) === 1, `${name}: source image panel reused`);
  ok((await p.locator('.first-question').innerText()).includes('What is causing my low iron or haemoglobin?'), `${name}: useful question beside the leading pattern`);
  ok(await p.evaluate(() => {
    const verification = document.querySelector('.verify-values');
    const pattern = document.querySelector('.pat');
    const question = document.querySelector('.first-question');
    return Boolean(verification.compareDocumentPosition(pattern) & Node.DOCUMENT_POSITION_FOLLOWING) && question.previousElementSibling === pattern;
  }), `${name}: values/source comparison precedes pattern, followed immediately by first question`);
  const order = await p.$$eval('#results > .card h2', (hs) => hs.map((h) => h.textContent.trim()));
  ok(order.findIndex((t) => t.startsWith('Patterns')) < order.findIndex((t) => t.startsWith('All values')), `${name}: patterns come before the full value list`);
  if (shots) await p.screenshot({ path: `screenshots/00-demo-results-${name}.png` });
  if (name === 'desktop') {
    await p.focus('#tabSample'); await p.keyboard.press('ArrowRight');
    ok(await p.evaluate(() => document.activeElement.id === 'tabUp' && !document.getElementById('paneUp').hidden), 'arrow key moves to Upload tab');
    await p.keyboard.press('End');
    ok(await p.evaluate(() => document.activeElement.id === 'tabManual'), 'End key moves to last tab');
    await p.click('#langHi');
    ok((await p.locator('#demoBtn').innerText()).includes('नमूना'), 'Hindi demo button text');
  }
  ok(!(await p.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)), `${name}: no horizontal overflow`);
  ok(errors.length === 0, `${name}: no console/page errors ${errors.join(' | ')}`);
  await p.close();
}
await b.close();
console.log(failed ? `${failed} FAILED` : 'ALL PASSED');
process.exit(failed ? 1 : 0);
