// Current-build OCR probe on reproducibly degraded SYNTHETIC images, not phone photographs.
// Usage: node scripts/photo-test.mjs [url] [runs=3] [output=evidence/photo-test-current.json] [seed=20261203]
// Does not regenerate existing sample PNGs or enable/download the optional semantic model.
import { chromium } from 'playwright';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, relative, resolve } from 'node:path';
import { arch, platform, release } from 'node:os';
import { fileURLToPath } from 'node:url';
import { SAMPLES } from '../src/samples.js';
import { matchAnalyte } from '../src/parser.js';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const url = process.argv[2] || 'http://localhost:4173/';
const runs = Number(process.argv[3] || 3);
const output = resolve(process.argv[4] || 'evidence/photo-test-current.json');
const seed = Number(process.argv[5] || 20261203);
if (!Number.isSafeInteger(runs) || runs < 1 || !Number.isSafeInteger(seed) || seed < 0 || seed > 0xffffffff) {
  throw new Error('Runs must be a positive integer; seed must be an unsigned 32-bit integer.');
}
if (output === resolve(root, 'evidence/photo-test.json')) throw new Error('Preserve historical evidence/photo-test.json; choose a different output path.');
const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex');
function git(args) {
  try { return execFileSync('git', args, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); }
  catch { return null; }
}
function sourceFingerprint() {
  // Hash actual current bytes (including unstaged/untracked source), rather than only HEAD.
  const scan = (dir) => readdirSync(resolve(root, dir), { withFileTypes: true }).flatMap((entry) => {
    const path = `${dir}/${entry.name}`;
    return entry.isDirectory() ? scan(path) : entry.isFile() ? [path] : [];
  });
  const relevant = (path) => /^(src|scripts|tests)\//.test(path) || /^public\/samples\//.test(path)
    || /^(package(?:-lock)?\.json|index\.html|vite\.config\.[^/]+|vercel\.json)$/.test(path);
  const tracked = git(['ls-files', '--cached', '--others', '--exclude-standard', '-z']);
  const paths = tracked === null
    ? [...['src', 'scripts', 'tests', 'public/samples'].filter((dir) => existsSync(resolve(root, dir))).flatMap(scan),
      ...['package.json', 'package-lock.json', 'index.html', 'vercel.json'].filter((path) => existsSync(resolve(root, path)))]
    : tracked.split('\0').filter(relevant);
  const files = [...new Set(paths)].sort().map((path) => ({ path,
    sha256: existsSync(resolve(root, path)) ? sha256(readFileSync(resolve(root, path))) : 'DELETED' }));
  return { algorithm: 'sha256', sha256: sha256(JSON.stringify(files)), files,
    scope: 'Current src/, scripts/, tests/, public/samples/, package manifests, index.html, Vite/Vercel config; excludes generated dist/, OCR vendor assets and evidence outputs.',
    gitRevision: git(['rev-parse', 'HEAD']), workingTreeDirty: Boolean(git(['status', '--porcelain'])),
    note: 'This fingerprints local source, not proof that the target URL serves it. Asset hashes below identify the JavaScript actually requested.' };
}
function expectedFor(sample) {
  return Object.fromEntries(sample.sections.flatMap(([, rows]) => rows.map((row) => {
    const { a } = matchAnalyte(row[0]);
    return [a.name.en, { value: Number(row[5] ?? row[1]), unit: a.unit }];
  })));
}
const fixtures = [...SAMPLES.map((sample) => ({ id: sample.id, kind: 'existing synthetic sample PNG', expected: expectedFor(sample) })),
  { id: 'synthetic-ft3-2-9', kind: 'synthetic browser-canvas decimal regression fixture; not a lab report or photograph',
    expected: { 'Free T3': { value: 2.9, unit: 'pg/mL' } } }];
const evidence = {
  when: new Date().toISOString(), url, source: sourceFingerprint(),
  conditions: { syntheticOnly: true, realPhone: false, optionalModelEnabled: false, seed,
    degradation: 'rotate 1.5deg, blur 0.6px, seeded noise +/-10, diagonal shadow to 25%, JPEG quality 0.6, image width 1800px plus 120px border',
    cache: 'Fresh Playwright browser context. First OCR job has a fresh browser cache/worker; later jobs reuse browser cache and OCR worker. OS/server caches are uncontrolled; no real-phone or opt-in-model download measurement.',
    reproducibility: 'Noise uses a per-run/per-fixture seeded LCG. Canvas fonts, JPEG codec and OCR may vary across browser/OS versions; uploaded-image SHA-256 identifies exact bytes.',
    timing: 'Elapsed milliseconds from file-input assignment through completed results rendering; includes OCR and analysis, excludes fixture generation and navigation.' },
  environment: { node: process.version, os: platform(), release: release(), arch: arch(), surface: 'headless desktop Chromium, emulated 1280x900 viewport; not a real mobile device' },
  fixtures, runs: [], errors: [], servedJavascript: [], summary: { expected: 0, exact: 0, wrong: 0, missing: 0, refused: 0, unconfirmed: 0, unexpectedAccepted: 0 },
};
mkdirSync(dirname(output), { recursive: true });
const save = () => writeFileSync(output, JSON.stringify(evidence, null, 2) + '\n');
let browser, activeRun;
try {
  browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, locale: 'en-US' });
  const page = await context.newPage();
  const assetReads = [];
  page.on('response', (response) => {
    if (response.request().resourceType() === 'script' && response.ok()) {
      assetReads.push(response.body().then((bytes) => evidence.servedJavascript.push({ url: response.url(), sha256: sha256(bytes) }))
        .catch((error) => evidence.errors.push({ stage: 'asset fingerprint', message: error.message })));
    }
  });
  const navigationStart = performance.now();
  await page.goto(url);
  evidence.environment.navigationMs = Math.round(performance.now() - navigationStart);
  evidence.environment.browserVersion = browser.version();
  evidence.environment.browser = await page.evaluate(() => ({ userAgent: navigator.userAgent, platform: navigator.platform,
    language: navigator.language, hardwareConcurrency: navigator.hardwareConcurrency, deviceMemory: navigator.deviceMemory ?? null,
    devicePixelRatio, viewport: { width: innerWidth, height: innerHeight } }));
  await page.locator('#semOn').uncheck();
  for (let run = 1; run <= runs; run++) {
    for (const [index, fixture] of fixtures.entries()) {
      const imageSeed = (seed + (run - 1) * fixtures.length + index) >>> 0;
      const dataUrl = await page.evaluate(async ({ id, imageSeed }) => {
        let img;
        if (id === 'synthetic-ft3-2-9') {
          // Keep the historical 3.1 sample intact; isolate the previously awkward 2.9 decimal.
          img = document.createElement('canvas'); img.width = 1200; img.height = 420;
          const ctx = img.getContext('2d'); ctx.fillStyle = 'white'; ctx.fillRect(0, 0, img.width, img.height);
          ctx.fillStyle = '#111'; ctx.font = 'bold 34px Arial'; ctx.fillText('SYNTHETIC OCR CHECK - NOT A PATIENT REPORT', 40, 70);
          ctx.font = '30px Arial'; ctx.fillText('Test                         Result        Unit        Reference', 40, 155);
          ctx.font = '36px Arial'; ctx.fillText('Free T3', 40, 230); ctx.fillText('2.9', 500, 230);
          ctx.fillText('pg/mL', 680, 230); ctx.fillText('2.3 - 4.2', 900, 230);
          ctx.font = '25px Arial'; ctx.fillText('Invented value for decimal-reading regression testing only.', 40, 340);
        } else {
          img = new Image(); img.src = new URL(`samples/${id}.png`, document.baseURI).href; await img.decode();
        }
        const width = 1800, height = Math.round(img.height * width / img.width);
        const canvas = document.createElement('canvas'); canvas.width = width + 120; canvas.height = height + 120;
        const ctx = canvas.getContext('2d'); ctx.fillStyle = '#d9d2c8'; ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.save(); ctx.translate(canvas.width / 2, canvas.height / 2); ctx.rotate(1.5 * Math.PI / 180); ctx.filter = 'blur(0.6px)';
        ctx.drawImage(img, -width / 2, -height / 2, width, height); ctx.restore();
        const gradient = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
        gradient.addColorStop(0, 'rgba(0,0,0,0)'); gradient.addColorStop(1, 'rgba(0,0,0,0.25)');
        ctx.fillStyle = gradient; ctx.fillRect(0, 0, canvas.width, canvas.height);
        const data = ctx.getImageData(0, 0, canvas.width, canvas.height);
        let state = imageSeed;
        for (let i = 0; i < data.data.length; i += 4) {
          state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
          const noise = (state / 4294967296 - 0.5) * 20;
          data.data[i] += noise; data.data[i + 1] += noise; data.data[i + 2] += noise;
        }
        ctx.putImageData(data, 0, 0);
        return canvas.toDataURL('image/jpeg', 0.6);
      }, { id: fixture.id, imageSeed });
      const buffer = Buffer.from(dataUrl.split(',')[1], 'base64');
      const start = performance.now();
      activeRun = { run, sample: fixture.id, imageSeed, imageSha256: sha256(buffer), imageBytes: buffer.length, startedAt: start };
      await page.setInputFiles('#file', { name: fixture.id + '-synthetic-degraded.jpg', mimeType: 'image/jpeg', buffer });
      await page.waitForSelector('#results .card', { timeout: 120000 });
      const elapsedMs = Math.round(performance.now() - start);
      const read = await page.$$eval('.rw', (rows) => rows.map((row) => ({
        analyte: row.querySelector('.rw-h b').textContent.trim(),
        value: Number(row.querySelector('.val').firstChild.textContent.trim()),
        unit: row.querySelector('.val small').textContent.trim(),
        source: row.querySelector('code')?.textContent ?? null,
      })));
      const unconfirmed = await page.$$eval('.conf fieldset legend b', (rows) => rows.map((row) => row.textContent.trim()));
      const refusalDetails = await page.$$eval('.chk-card > ul > li', (rows) => rows.map((row) => row.textContent.trim()));
      const refused = refusalDetails.map((line) => ({ analyte: matchAnalyte(line)?.a.name.en ?? null, detail: line }));
      const outcomes = Object.entries(fixture.expected).map(([analyte, expected]) => {
        const accepted = read.filter((row) => row.analyte === analyte);
        const status = accepted.length ? accepted.every((row) => row.value === expected.value && row.unit === expected.unit) ? 'exact' : 'wrong'
          : unconfirmed.includes(analyte) ? 'unconfirmed' : refused.some((row) => row.analyte === analyte) ? 'refused' : 'missing';
        return { analyte, expected, status, accepted };
      });
      const unexpectedAccepted = read.filter((row) => !(row.analyte in fixture.expected));
      const record = { run, sample: fixture.id, imageSeed, imageSha256: sha256(buffer), imageBytes: buffer.length,
        elapsedMs, cacheCondition: evidence.runs.length ? 'reused browser cache and OCR worker' : 'fresh browser cache and first OCR worker job',
        outcomes, accepted: read, unconfirmed, refused, refusalDetails, unexpectedAccepted,
        rawOcrText: await page.locator('#ocrText').inputValue() };
      evidence.runs.push(record);
      activeRun = null;
      evidence.summary.expected += outcomes.length;
      for (const outcome of outcomes) evidence.summary[outcome.status]++;
      evidence.summary.unexpectedAccepted += unexpectedAccepted.length;
      save();
      console.log(`run ${run} ${fixture.id}: ${elapsedMs}ms ${JSON.stringify(Object.fromEntries(['exact', 'wrong', 'missing', 'refused', 'unconfirmed'].map((status) => [status, outcomes.filter((outcome) => outcome.status === status).length])))}`);
      await page.click('#clearTop');
    }
  }
  await Promise.all(assetReads);
  evidence.completed = true;
} catch (error) {
  evidence.completed = false;
  if (activeRun) {
    const { startedAt, ...attempt } = activeRun;
    evidence.runs.push({ ...attempt, status: 'failed', elapsedMs: Math.round(performance.now() - startedAt), error: error.message,
      note: 'Incomplete OCR attempt; no outcome accuracy or missing-value claim is made for this attempt.' });
  }
  evidence.errors.push({ stage: browser ? 'browser OCR probe' : 'browser launch', message: error.message });
  process.exitCode = 1;
  console.error(error.message);
} finally {
  if (browser) await browser.close();
  evidence.finishedAt = new Date().toISOString();
  save();
  console.log(`Evidence: ${relative(process.cwd(), output)}\nSUMMARY ${JSON.stringify(evidence.summary)}`);
}
