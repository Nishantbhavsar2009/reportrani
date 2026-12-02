// Optional AI boost check: unusual names matched semantically; unsupported tests not matched.
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
const b = await chromium.launch(); const p = await b.newPage();
const hosts = new Set(); p.on('request', (r) => { if (!/^(blob:|data:)/.test(r.url())) hosts.add(new URL(r.url()).host); });
const errors = [];
p.on('pageerror', (e) => errors.push(String(e)));
p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
const url = process.argv[2] || 'http://localhost:4173/';
try {
await p.goto(url);
await p.check('#semOn');
await p.click('.sample[data-id="sample-thyroid"]'); await p.waitForSelector('#results .card', { timeout: 180000 });
await p.evaluate(() => document.querySelectorAll('#results details').forEach((d) => (d.open = true)));
await p.fill('#ocrText', 'Serum 25 Hydroxycholecalciferol   18 ng/mL\nIron Stores Protein   9 ng/mL\nErythrocyte Sedimentation Rate   22 mm/hr\nCreatinine   0.8 mg/dL\nSodium   139 mmol/L\nHaemoglobin 10.1 g/dL');
await p.click('#reBtn');
await p.waitForFunction(() => [...document.querySelectorAll('.rw-h b')].some((b) => b.textContent.startsWith('Ferritin')) || document.body.innerText.includes('AI boost unavailable'), null, { timeout: 180000 });
const values = await p.$$eval('#results .rw', (rows) => Object.fromEntries(rows.map((row) => [row.querySelector('.rw-h b').textContent.trim(), Number(row.querySelector('.val').firstChild.textContent.trim())])));
assert.deepEqual(values, { 'Vitamin D (25-OH)': 18, 'Ferritin (iron stores)': 9, Haemoglobin: 10.1 });
assert.equal(await p.locator('.conf').count(), 0, 'no hidden conflicts from false semantic matches');
const text = await p.locator('#results').textContent();
const unsupported = await p.locator('.unmatched-lines li').allTextContents();
assert.deepEqual(unsupported.map((line) => line.replace(/\s+/g, ' ').trim()).sort(), [
  'Erythrocyte Sedimentation Rate 22 mm/hr', 'Creatinine 0.8 mg/dL', 'Sodium 139 mmol/L',
].sort(), 'unsupported inputs must stay unassessed, rather than being assigned supported names');
assert.ok(!text.includes('AI boost unavailable'), 'test must exercise the actual optional model');
const ownHost = new URL(url).host;
const foreign = [...hosts].filter((host) => host !== ownHost && !/^(?:huggingface\.co|(?:[^.]+\.)+huggingface\.co|(?:[^.]+\.)+hf\.co|cdn\.jsdelivr\.net)$/.test(host));
assert.deepEqual(foreign, [], 'only site/model asset hosts allowed');
assert.deepEqual(errors, [], 'no console or page errors');
console.log('PASS exact semantic analyte/value map, unsupported lines, conflicts, hosts and errors');
} finally { await b.close(); }
