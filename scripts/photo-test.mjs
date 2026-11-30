// Robustness check: degrade a sample (rotate, blur, noise, shadow gradient, JPEG, smaller) and OCR it.
import { chromium } from 'playwright';
const url = process.argv[2] || 'http://localhost:4173/';
const b = await chromium.launch(); const p = await b.newPage();
await p.goto(url);
for (const id of ['sample-iron', 'sample-thyroid', 'sample-metabolic']) {
  const dataUrl = await p.evaluate(async (id) => {
    const img = new Image(); img.src = `/samples/${id}.png`; await img.decode();
    const w = 1800, h = Math.round(img.height * 1800 / img.width);
    const c = document.createElement('canvas'); c.width = w + 120; c.height = h + 120;
    const x = c.getContext('2d'); x.fillStyle = '#d9d2c8'; x.fillRect(0, 0, c.width, c.height);
    x.save(); x.translate(c.width / 2, c.height / 2); x.rotate(1.5 * Math.PI / 180); x.filter = 'blur(0.6px)';
    x.drawImage(img, -w / 2, -h / 2, w, h); x.restore();
    const g = x.createLinearGradient(0, 0, c.width, c.height); g.addColorStop(0, 'rgba(0,0,0,0.0)'); g.addColorStop(1, 'rgba(0,0,0,0.25)');
    x.fillStyle = g; x.fillRect(0, 0, c.width, c.height);
    const d = x.getImageData(0, 0, c.width, c.height);
    for (let i = 0; i < d.data.length; i += 4) { const n = (Math.random() - 0.5) * 20; d.data[i] += n; d.data[i + 1] += n; d.data[i + 2] += n; }
    x.putImageData(d, 0, 0);
    return c.toDataURL('image/jpeg', 0.6);
  }, id);
  const buf = Buffer.from(dataUrl.split(',')[1], 'base64');
  await p.setInputFiles('#file', { name: id + '-photo.jpg', mimeType: 'image/jpeg', buffer: buf });
  await p.waitForSelector('#results .card', { timeout: 90000 }); await p.waitForTimeout(400);
  if (process.env.DUMP) console.log(await p.inputValue('#ocrText'));
  const vals = await p.$$eval('.rw .val', (els) => els.map((e) => e.firstChild.textContent.trim()));
  const s = (await import('../src/samples.js')).SAMPLES.find((x) => x.id === id);
  const exp = s.sections.flatMap(([, r]) => r.map((x) => String(Number(x[5] ?? x[1]))));
  const wrong = vals.filter((v) => !exp.includes(v));
  console.log('   silently-wrong values:', JSON.stringify(wrong), 'missing:', exp.filter((e) => !vals.includes(e)).length);
  const n = vals.length;
  const unread = await p.locator('.conf fieldset').count();
  console.log(id, 'rows parsed from degraded photo:', n, 'conflicts to confirm:', unread);
  await p.evaluate(() => { document.getElementById('results').innerHTML = ''; });
  await p.setInputFiles('#file', []);
}
await b.close();
