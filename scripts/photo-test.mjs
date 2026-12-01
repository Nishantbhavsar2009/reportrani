// Robustness probe on DEGRADED copies of the synthetic samples (rotation 1.5deg, blur 0.6px, noise +-10,
// shadow gradient, JPEG q0.6). Compares {analyte: value} maps and saves per-analyte evidence.
// Usage: node scripts/photo-test.mjs [url] [runs]
import { chromium } from 'playwright';
import { writeFileSync, mkdirSync } from 'node:fs';
import { SAMPLES } from '../src/samples.js';
import { matchAnalyte } from '../src/parser.js';
const url = process.argv[2] || 'http://localhost:4173/';
const runs = Number(process.argv[3] || 3);
const b = await chromium.launch(); const p = await b.newPage();
await p.goto(url);
const evidence = { when: new Date().toISOString(), url, conditions: 'rotate 1.5deg, blur 0.6px, noise +-10, shadow gradient, JPEG q0.6, width 1800px', runs: [] };
let total = 0, exact = 0, wrongN = 0, missingN = 0, confN = 0;
for (let r = 1; r <= runs; r++) {
  for (const s of SAMPLES) {
    const dataUrl = await p.evaluate(async (id) => {
      const img = new Image(); img.src = `/samples/${id}.png`; await img.decode();
      const w = 1800, h = Math.round(img.height * 1800 / img.width);
      const c = document.createElement('canvas'); c.width = w + 120; c.height = h + 120;
      const x = c.getContext('2d'); x.fillStyle = '#d9d2c8'; x.fillRect(0, 0, c.width, c.height);
      x.save(); x.translate(c.width / 2, c.height / 2); x.rotate(1.5 * Math.PI / 180); x.filter = 'blur(0.6px)';
      x.drawImage(img, -w / 2, -h / 2, w, h); x.restore();
      const g = x.createLinearGradient(0, 0, c.width, c.height); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.25)');
      x.fillStyle = g; x.fillRect(0, 0, c.width, c.height);
      const d = x.getImageData(0, 0, c.width, c.height);
      for (let i = 0; i < d.data.length; i += 4) { const n = (Math.random() - 0.5) * 20; d.data[i] += n; d.data[i + 1] += n; d.data[i + 2] += n; }
      x.putImageData(d, 0, 0);
      return c.toDataURL('image/jpeg', 0.6);
    }, s.id);
    await p.setInputFiles('#file', { name: s.id + '-photo.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(dataUrl.split(',')[1], 'base64') });
    await p.waitForSelector('#results .card', { timeout: 120000 }); await p.waitForTimeout(500);
    const got = Object.fromEntries(await p.$$eval('.rw', (els) => els.map((e) => [e.querySelector('.rw-h b').textContent.trim(), e.querySelector('.val').firstChild.textContent.trim()])));
    const conflicts = await p.$$eval('.conf fieldset legend b', (els) => els.map((e) => e.textContent.trim()));
    const expected = Object.fromEntries(s.sections.flatMap(([, rows]) => rows.map((x) => [matchAnalyte(x[0]).a.name.en, String(Number(x[5] ?? x[1]))])));
    const wrong = Object.entries(got).filter(([k, v]) => expected[k] !== v).map(([k, v]) => ({ analyte: k, got: v, expected: expected[k] ?? null }));
    const missing = Object.keys(expected).filter((k) => !(k in got) && !conflicts.includes(k));
    const nExact = Object.entries(got).filter(([k, v]) => expected[k] === v).length;
    total += Object.keys(expected).length; exact += nExact; wrongN += wrong.length; missingN += missing.length; confN += conflicts.length;
    evidence.runs.push({ run: r, sample: s.id, exact: nExact, expectedCount: Object.keys(expected).length, silentlyWrong: wrong, missing, sentToConfirmation: conflicts, read: got });
    console.log(`run ${r} ${s.id}: exact ${nExact}/${Object.keys(expected).length} wrong ${JSON.stringify(wrong)} missing ${JSON.stringify(missing)} confirm ${JSON.stringify(conflicts)}`);
    await p.click('#clearTop');
  }
}
evidence.summary = { total, exact, silentlyWrong: wrongN, missing: missingN, sentToConfirmation: confN };
mkdirSync('evidence', { recursive: true });
writeFileSync('evidence/photo-test.json', JSON.stringify(evidence, null, 1));
console.log('SUMMARY', JSON.stringify(evidence.summary));
await b.close();
