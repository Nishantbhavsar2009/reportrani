// SILENT DRAFT demo video: drives the site through the SUBMISSION_PACKAGE.md shot list and records it.
// Usage: node scripts/draft-video.mjs [url]
//   -> media/video/raw/*.webm and media/video/timeline.json (shot start/end seconds, for the .srt and GIF)
// This is a draft for the owner to narrate over (or re-record by hand). It is never uploaded anywhere.
// Notes: headless recording shows no browser URL bar or DevTools; the "network" shot uses a clearly labelled
// overlay listing the requests Playwright itself recorded in this run, as a stand-in for the DevTools panel.
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync, rmSync } from 'node:fs';
const url = process.argv[2] || 'https://hackathon-girls-who-code.vercel.app/';
const repo = 'https://github.com/Nishantbhavsar2009/reportrani';
const dir = 'media/video';
rmSync(`${dir}/raw`, { recursive: true, force: true });
mkdirSync(`${dir}/raw`, { recursive: true });
const own = new URL(url).host;

const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1, recordVideo: { dir: `${dir}/raw`, size: { width: 1280, height: 720 } } });
// Visible cursor (headless recordings do not draw the mouse pointer).
await ctx.addInitScript(() => {
  addEventListener('DOMContentLoaded', () => {
    const c = document.createElement('div');
    c.style.cssText = 'position:fixed;left:-40px;top:-40px;width:22px;height:22px;border-radius:50%;background:rgba(138,43,92,.35);border:2px solid #8a2b5c;z-index:2147483647;pointer-events:none;transform:translate(-50%,-50%);transition:transform .12s';
    document.body.appendChild(c);
    addEventListener('mousemove', (e) => { c.style.left = e.clientX + 'px'; c.style.top = e.clientY + 'px'; }, true);
    addEventListener('mousedown', () => { c.style.transform = 'translate(-50%,-50%) scale(.7)'; }, true);
    addEventListener('mouseup', () => { c.style.transform = 'translate(-50%,-50%)'; }, true);
  });
});
const p = await ctx.newPage();
const t0 = Date.now();
const now = () => (Date.now() - t0) / 1000;
const requests = [];
p.on('request', (r) => { const u = r.url(); if (!u.startsWith('data:') && !u.startsWith('blob:')) requests.push({ host: new URL(u).host, path: new URL(u).pathname }); });

const shots = [];
let cur = null;
const begin = (id, plannedEnd) => { if (cur) cur.end = now(); cur = { id, start: now(), plannedEnd }; shots.push(cur); };
const holdUntil = async (sec) => { const ms = (sec - now()) * 1000; if (ms > 0) await p.waitForTimeout(ms); };
const pause = (ms) => p.waitForTimeout(ms);
const marks = {};

async function moveTo(sel, opts = {}) {
  const box = await p.locator(sel).first().boundingBox();
  if (!box) return;
  await p.mouse.move(box.x + (opts.dx ?? box.width / 2), box.y + (opts.dy ?? box.height / 2), { steps: 18 });
}
async function clickSel(sel) { await moveTo(sel); await pause(250); await p.locator(sel).first().click(); }
// Smooth scroll so the element's top sits `offset` px below the top of the viewport.
async function glideTo(sel, offset = 90, ms = 1200) {
  const target = await p.evaluate(([s, o]) => { const e = document.querySelector(s); return e ? e.getBoundingClientRect().top + scrollY - o : scrollY; }, [sel, offset]);
  const from = await p.evaluate(() => scrollY);
  const steps = Math.max(8, Math.round(ms / 40));
  for (let i = 1; i <= steps; i++) {
    const k = i / steps; const e = k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2;
    await p.evaluate((y) => window.scrollTo(0, y), from + (target - from) * e);
    await pause(ms / steps);
  }
}

// 0:00-0:15 Home page
begin('home', 15);
await p.goto(url, { waitUntil: 'load' });
await pause(1500);
await moveTo('#h1', { dx: 200 }); await pause(4000);
await moveTo('#privBadge'); await pause(4000);
await moveTo('#lead', { dx: 300 });
await holdUntil(15);

// 0:15-0:45 How the AI works box, then one tap on the synthetic sample
begin('demo', 45);
await glideTo('.how', 120, 1500);
for (const id of ['#how1t', '#how2t', '#how3t']) { await moveTo(id); await pause(1800); }
await glideTo('.hero', 20, 1000);
await pause(600);
await clickSel('#demoBtn');
marks.tap = now();
await p.waitForSelector('#results .pat', { timeout: 180000 });
marks.results = now();
await pause(1500);
await moveTo('#results .pat h3');
await holdUntil(45);

// 0:45-1:10 Pattern first, then verify Hb/ferritin against the image and the "read from" lines
begin('verify', 70);
await glideTo('#results > .card:nth-of-type(2)', 70, 1200);
await moveTo('#results .pat p', { dx: 120 }); await pause(3500);
await glideTo('.source-image', 260, 1800);
await clickSel('.source-image summary');
await pause(1500);
await glideTo('.source-image', 70, 1200);
await moveTo('.srcimg', { dx: 120, dy: 150 }); await pause(3500);
await glideTo('.rw', 120, 1800);
await moveTo('.rw .val'); await pause(1500);
await moveTo('.rw code'); await pause(2500);
const ferr = p.locator('.rw', { hasText: 'Ferritin' }).first();
await ferr.scrollIntoViewIfNeeded(); await pause(300);
const fb = await ferr.boundingBox();
if (fb) { await p.evaluate((y) => window.scrollBy({ top: y - 160, behavior: 'smooth' }), fb.y); await pause(900); }
await moveTo('.rw:has-text("Ferritin") .val');
await holdUntil(70);

// 1:10-1:30 Hindi
begin('hindi', 90);
await p.evaluate(() => window.scrollTo(0, 0)); await pause(300);
await clickSel('#langHi');
await pause(800);
await glideTo('#results > .card:nth-of-type(2)', 70, 1500);
await moveTo('#results .pat h3'); await pause(5000);
await glideTo('#questions', 80, 1500);
await moveTo('#questions + ol li'); await pause(3000);
await holdUntil(90);

// 1:30-1:50 Make the two readings disagree, confirm, then Sources
begin('conflict', 110);
await clickSel('#langEn'); await pause(500);
const det = p.locator('details:has(#ocrText)');
await glideTo('details:has(#ocrText)', 200, 1500);
await clickSel('details:has(#ocrText) > summary');
await pause(800);
await glideTo('#ocrText', 120, 800);
await clickSel('#ocrText');
await p.evaluate(() => {
  const t = document.getElementById('ocrText'); const k = t.value.search(/===.*===/);
  const tail = t.value.slice(k).replace(/(Ha?emoglobin[^\n]*?)9\.6/i, '$18.6');
  t.value = t.value.slice(0, k) + tail; t.focus();
  const i = k + tail.search(/8\.6/); t.setSelectionRange(i, i + 3); t.scrollTop = Math.max(0, t.value.slice(0, i).split('\n').length * 18 - 60);
});
await pause(2000);
await clickSel('#reBtn');
await p.waitForSelector('.conf');
await glideTo('.conf', 90, 900);
await moveTo('.conf label'); await pause(1500);
await p.locator('input[name="c-hb"][value="9.6"]').check();
await pause(1200);
await clickSel('#confForm button');
await p.waitForSelector('#results .pat');
await pause(1500);
await glideTo('details:has(.src-list)', 300, 1400);
await clickSel('details:has(.src-list) > summary');
await pause(700);
await moveTo('.src-list a');
await holdUntil(110);
void det;

// 1:50-2:10 Network (stand-in overlay for DevTools), then the optional AI boost
begin('network', 130);
const showLog = async (title) => p.evaluate(([reqs, own, title]) => {
  let o = document.getElementById('__netlog');
  if (!o) { o = document.createElement('div'); o.id = '__netlog'; document.body.appendChild(o); }
  o.style.cssText = 'position:fixed;right:16px;top:70px;width:560px;max-height:600px;overflow:hidden;background:#2a1f27;color:#f6eef2;border-radius:12px;padding:16px 18px;font:12px/1.55 ui-monospace,Menlo,monospace;z-index:2147483600;box-shadow:0 10px 40px #0006';
  const uniq = [...new Map(reqs.map((r) => [r.host + r.path, r])).values()];
  o.innerHTML = `<div style="font:700 15px system-ui;margin-bottom:4px">${title}</div><div style="font:12px system-ui;color:#d9c6d1;margin-bottom:10px">Recorded by the Playwright automation in this run (stand-in for the DevTools Network panel)</div>` +
    uniq.slice(-22).map((r) => `<div><span style="color:${r.host === own ? '#9fe0bd' : '#ffc27a'}">${r.host}</span> ${r.path.length > 44 ? r.path.slice(0, 42) + '…' : r.path}</div>`).join('');
}, [requests, own, title]);
await p.evaluate(() => window.scrollTo(0, 0));
await showLog('Network requests so far (AI boost off)');
await pause(6000);
await clickSel('#semOn');
await pause(800);
const det2 = 'details:has(#ocrText)';
await glideTo(det2, 200, 1000);
if (!(await p.locator('#ocrText').isVisible())) await clickSel(`${det2} > summary`);
await p.fill('#ocrText', 'Serum 25 Hydroxycholecalciferol 18 ng/mL\nIron Stores Protein 9 ng/mL\nCreatinine 0.8 mg/dL');
await pause(800);
await clickSel('#reBtn');
const tModel = Date.now();
const refresh = setInterval(() => showLog('Network requests (AI boost ticked)').catch(() => {}), 700);
// Wait for the re-analysis of the edited text (the old 15-row result stays on screen until it finishes).
await p.waitForFunction(() => { const n = [...document.querySelectorAll('#results .rw-h b')].map((e) => e.textContent); return (n.length > 0 && n.length <= 3 && !n.some((t) => t.startsWith('Haemoglobin'))) || document.querySelector('#results .err'); }, null, { timeout: 150000 }).catch(() => {});
clearInterval(refresh);
marks.modelSecs = (Date.now() - tModel) / 1000;
await showLog('Network requests (AI boost ticked)');
await p.evaluate(() => window.scrollTo(0, 0));
await pause(600);
await glideTo('#results > .card', 70, 900);
await pause(1500);
await glideTo('#results .rw', 160, 1200);
await pause(2500);
marks.aiRows = await p.$$eval('#results .rw-h b', (els) => els.map((e) => e.textContent.trim()));
await holdUntil(130);

// 2:10-2:30 Home, GitHub repo, end on working results
begin('close', 150);
await p.evaluate(() => document.getElementById('__netlog')?.remove());
await clickSel('#clearTop');
await pause(2500);
await p.goto(repo, { waitUntil: 'domcontentloaded' }).catch(() => {});
await pause(5000);
await p.goto(url, { waitUntil: 'load' });
await pause(800);
await clickSel('#demoBtn');
await p.waitForSelector('#results .pat', { timeout: 180000 });
await pause(800);
await glideTo('#results > .card:nth-of-type(2)', 70, 1200);
await holdUntil(150);
await pause(1500);
cur.end = now();

const video = p.video();
await ctx.close();
const raw = await video.path();
await b.close();
writeFileSync(`${dir}/timeline.json`, JSON.stringify({ url, recorded: new Date().toISOString(), raw, shots, marks, hostsContacted: [...new Set(requests.map((r) => r.host))] }, null, 2));
console.log(JSON.stringify({ raw, shots, marks }, null, 1));
