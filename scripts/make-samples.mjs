// Renders the SYNTHETIC sample reports to PNG (clearly watermarked) via headless Chromium.
import { chromium } from 'playwright';
import { SAMPLES } from '../src/samples.js';

const html = (s) => `<!doctype html><meta charset="utf-8"><style>
body{margin:0;background:#fff;font-family:Arial,Helvetica,sans-serif;color:#111;width:1100px;position:relative}
.wrap{padding:36px 48px 40px}
.hd{display:flex;justify-content:space-between;border-bottom:3px solid #222;padding-bottom:10px;margin-bottom:6px}
.lab{font-size:26px;font-weight:700}.sub{font-size:13px;color:#444}
.syn{background:#ffe08a;border:2px solid #b07d00;padding:8px 12px;font-weight:700;font-size:15px;margin:10px 0}
.pt{font-size:16px;margin:10px 0 4px}
h3{margin:20px 0 6px;font-size:16px;background:#eee;padding:6px 8px;letter-spacing:.04em}
table{width:100%;border-collapse:collapse;font-size:20px}
th{text-align:left;font-size:13px;color:#444;border-bottom:1px solid #999;padding:4px 6px}
td{padding:8px 6px;border-bottom:1px solid #ddd}td.v{font-weight:700}td.f{font-weight:700;width:28px}
.foot{margin-top:24px;font-size:12px;color:#555}
.wm{position:absolute;left:0;right:0;top:46%;text-align:center;font-size:84px;font-weight:800;color:rgba(200,0,0,.07);transform:rotate(-18deg);pointer-events:none}
</style><div class="wrap"><div class="hd"><div><div class="lab">SAMPLE DIAGNOSTICS LAB</div><div class="sub">Fictional laboratory, for software testing only</div></div><div class="sub">Report date: ${s.date}</div></div>
<div class="syn">SYNTHETIC SAMPLE: fictional patient and invented numbers. Not a real report.</div>
<div class="pt">Patient: ${s.patient}</div>
${s.sections.map(([t, rows]) => `<h3>${t}</h3><table><tr><th>TEST NAME</th><th>RESULT</th><th></th><th>UNIT</th><th>BIOLOGICAL REF. INTERVAL</th></tr>${rows.map(([n, v, u, r, fl]) => `<tr><td>${n}</td><td class="v">${v}</td><td class="f">${fl}</td><td>${u}</td><td>${r}</td></tr>`).join('')}</table>`).join('')}
<div class="foot">*** End of synthetic report ***</div></div><div class="wm">SYNTHETIC</div>`;

const b = await chromium.launch();
for (const s of SAMPLES) {
  const p = await b.newPage({ viewport: { width: 1100, height: 800 }, deviceScaleFactor: 3 });
  await p.setContent(html(s));
  await p.locator('body').screenshot({ path: `public/samples/${s.id}.png` });
  await p.close();
  // Small card thumbnail (top of the report, 800x345 JPEG) so the sample buttons don't download the full OCR image.
  const t = await b.newPage({ viewport: { width: 1100, height: 800 }, deviceScaleFactor: 800 / 1100 });
  await t.setContent(html(s));
  await t.screenshot({ path: `public/samples/thumbs/${s.id}.jpg`, type: 'jpeg', quality: 80, clip: { x: 0, y: 0, width: 1100, height: 474 } });
  await t.close();
}
await b.close();
console.log('samples written');
