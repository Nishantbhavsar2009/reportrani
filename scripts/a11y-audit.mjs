// axe-core accessibility audit of the real page in several states (home, results, Hindi, conflict card, manual form).
// Usage: node scripts/a11y-audit.mjs [url] [--json out.json]
// Exits non-zero if any serious/critical violation is found. WCAG 2.x A/AA rules plus best practices.
import { chromium } from 'playwright';
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const axeSrc = readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
const url = process.argv[2] || 'http://localhost:4173/';
const jsonOut = process.argv.includes('--json') ? process.argv[process.argv.indexOf('--json') + 1] : null;

const b = await chromium.launch();
const p = await (await b.newContext({ viewport: { width: 1280, height: 900 }, bypassCSP: true })).newPage();
const report = {};
async function audit(state) {
  await p.addScriptTag({ content: axeSrc });
  const r = await p.evaluate(async () => window.axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'] } }));
  report[state] = r.violations.map((v) => ({ id: v.id, impact: v.impact, help: v.help, nodes: v.nodes.length, targets: v.nodes.slice(0, 4).map((n) => n.target.join(' ')) }));
  console.log(`${state}: ${r.violations.length} violation type(s), ${r.passes.length} passing rules`);
  for (const v of report[state]) console.log(`  [${v.impact}] ${v.id} x${v.nodes}: ${v.help} -> ${v.targets.join(', ')}`);
}

await p.goto(url, { waitUntil: 'load' });
await audit('home-en');
await p.click('#tabManual');
await audit('manual-form-en');
await p.click('#langHi');
await audit('home-hi');
await p.click('#langEn');
await p.click('#demoBtn');
await p.waitForSelector('#results .pat', { timeout: 120000 });
await p.evaluate(() => document.querySelectorAll('#results details').forEach((d) => { d.open = true; }));
await audit('results-en');
await p.click('#langHi');
await p.evaluate(() => document.querySelectorAll('#results details').forEach((d) => { d.open = true; }));
await audit('results-hi');
await p.click('#langEn');
// Conflict card: two readings of Hb that disagree, entered through the editable OCR text.
await p.evaluate(() => document.querySelectorAll('#results details').forEach((d) => { d.open = true; }));
await p.fill('#ocrText', 'Haemoglobin 14.6 g/dL\n=== second reading ===\nHaemoglobin 4.6 g/dL\nFerritin 7 ng/mL ');
await p.click('#reBtn');
await p.waitForSelector('.conf');
const hasConf = await p.locator('#confForm').count();
console.log(`conflict card present: ${hasConf > 0}`);
await audit('conflict-en');
await b.close();

const serious = Object.values(report).flat().filter((v) => v.impact === 'serious' || v.impact === 'critical');
if (jsonOut) writeFileSync(jsonOut, JSON.stringify(report, null, 2));
console.log(serious.length ? `${serious.length} serious/critical violation type(s)` : 'NO serious/critical violations');
process.exit(serious.length ? 1 : 0);
