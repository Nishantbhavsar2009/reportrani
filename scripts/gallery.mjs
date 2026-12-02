// Devpost gallery: 16:9 PNG screenshots of the (live) site at key moments plus a 1:1 thumbnail.
// Usage: node scripts/gallery.mjs [url]   -> media/gallery/*.png and media/gallery/network-log.json
// Everything shown is the real page driven by Playwright; the only composed image is 06-privacy-network.png,
// which places the real page next to the list of requests Playwright recorded during this same run.
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';
const url = process.argv[2] || 'https://hackathon-girls-who-code.vercel.app/';
const out = 'media/gallery';
mkdirSync(out, { recursive: true });
const own = new URL(url).host;

const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 1 });
const p = await ctx.newPage();
const requests = [];
p.on('request', (r) => { const u = r.url(); if (!u.startsWith('data:') && !u.startsWith('blob:')) requests.push({ host: new URL(u).host, path: new URL(u).pathname, type: r.resourceType() }); });
const shot = (name) => p.screenshot({ path: `${out}/${name}.png` });
const scrollTo = (sel, offset = 90) => p.evaluate(([s, o]) => { const e = document.querySelector(s); window.scrollTo(0, e.getBoundingClientRect().top + scrollY - o); }, [sel, offset]);
const openDetails = () => p.evaluate(() => document.querySelectorAll('#results details').forEach((d) => { d.open = true; }));
const settle = () => p.waitForTimeout(700);

await p.goto(url, { waitUntil: 'load' });
await settle();
await shot('01-first-screen');

await p.click('#demoBtn');
await p.waitForSelector('#results .pat', { timeout: 120000 });
await settle();
await scrollTo('#resTitle', 90);
await settle();
await shot('02-sample-results-pattern');

await scrollTo('#questions', 80);
await settle();
await shot('03-doctor-questions');

// Verify step: each value row shows the exact line the reader took it from.
await scrollTo('.rw', 140);
await settle();
await shot('04-check-against-image');

await p.click('#langHi');
await settle();
await scrollTo('#results > .card:nth-of-type(2)', 70);
await settle();
await shot('05-hindi-results');
await p.click('#langEn');
await settle();

// Conflict: editable OCR text with two readings of haemoglobin that disagree (typed here for the demo).
await openDetails();
await p.fill('#ocrText', 'Haemoglobin 9.6 g/dL\n=== second reading ===\nHaemoglobin 8.6 g/dL\nFerritin 7 ng/mL');
await p.click('#reBtn');
await p.waitForSelector('.conf');
await settle();
await scrollTo('.conf', 90);
await settle();
await shot('06-confirm-conflicting-readings');

// Thumbnail 1:1 (phone width, results pattern) before the network composite.
await p.click('#clearTop');
const m = await (await b.newContext({ viewport: { width: 540, height: 540 }, deviceScaleFactor: 2 })).newPage();
await m.goto(url, { waitUntil: 'load' });
await m.click('#demoBtn');
await m.waitForSelector('#results .pat', { timeout: 120000 });
await m.waitForTimeout(800);
await m.evaluate(() => { const e = document.querySelector('#results .pat'); window.scrollTo(0, e.getBoundingClientRect().top + scrollY - 150); });
await m.waitForTimeout(600);
await m.screenshot({ path: `${out}/thumbnail-1x1.png` });

// Privacy: real page (left) + the requests Playwright recorded during this run (right).
const uniq = [...new Map(requests.map((r) => [r.host + r.path, r])).values()];
writeFileSync(`${out}/network-log.json`, JSON.stringify({ url, recorded: new Date().toISOString(), aiBoost: 'off', requests: uniq }, null, 2));
await p.setViewportSize({ width: 1000, height: 900 });
await p.evaluate(() => window.scrollTo(0, 0));
await settle();
const left = (await p.screenshot()).toString('base64');
const hosts = [...new Set(uniq.map((r) => r.host))];
const esc = (s) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
const rows = uniq.map((r) => `<li><span class="h${r.host === own ? '' : ' x'}">${esc(r.host)}</span>${esc(r.path.length > 46 ? r.path.slice(0, 44) + '…' : r.path)}</li>`).join('');
const c = await (await b.newContext({ viewport: { width: 1600, height: 900 } })).newPage();
await c.setContent(`<style>body{margin:0;display:flex;font:15px/1.45 system-ui;background:#2a1f27;color:#f6eef2}
img{width:1000px;height:900px;display:block}.r{padding:28px 30px;width:600px;box-sizing:border-box;overflow:hidden}
h1{font-size:22px;margin:0 0 6px}p{margin:0 0 14px;color:#d9c6d1;font-size:14px}ul{list-style:none;padding:0;margin:0;font:12.5px/1.6 ui-monospace,Menlo,monospace}
.h{color:#9fe0bd;margin-right:8px}.h.x{color:#ff9d94}.big{font-size:17px;color:#9fe0bd;font-weight:700;margin:12px 0}</style>
<img src="data:image/png;base64,${left}"><div class="r"><h1>Network requests in this run</h1>
<p>Recorded by Playwright while loading the page, reading the SYNTHETIC iron sample, switching to Hindi and re-analysing edited text (AI boost off), ${new Date().toISOString().slice(0, 10)}.</p>
<div class="big">Hosts contacted: ${hosts.map(esc).join(', ')}</div><ul>${rows}</ul></div>`);
await c.screenshot({ path: `${out}/07-privacy-network.png` });
await b.close();
console.log('hosts:', hosts.join(', '), '| requests:', uniq.length);
