import test from 'node:test';
import assert from 'node:assert/strict';
import { deferred, flush, mainHarness } from './helpers/main-harness.js';

const conflictText = 'Haemoglobin 8 g/dL\n=== SECOND PASS ===\nHaemoglobin 13 g/dL';
const visibleText = (h) => h.$('results').textContent;

test('accepted Hb and ferritin can be checked beside their source before the leading pattern and question', async () => {
  const h = await mainHarness({ recognise: async () => 'Haemoglobin 96 g/L\nFerritin 7 ug/L' });
  await h.upload();
  const verify = h.document.querySelector('.verify-values');
  assert.ok(verify, 'the verification interaction precedes interpretation');
  assert.match(verify.textContent, /Haemoglobin.*9\.6 g\/dL.*Haemoglobin 96 g\/L/s);
  assert.match(verify.textContent, /Ferritin.*7 ng\/mL.*Ferritin 7 ug\/L/s);
  const imagePanel = verify.querySelector('.source-image');
  assert.ok(imagePanel);
  assert.equal(imagePanel.getAttribute('open'), '', 'source comparison is open by default');
  assert.equal(verify.querySelector('.srcimg').getAttribute('src'), 'blob:test-1');
  assert.equal(h.$('results').querySelectorAll('.srcimg').length, 1, 'reuse the source image panel');
  assert.equal(h.$('results').querySelectorAll('.rw').length, 2, 'full value rows stay unique');
  const html = h.$('results').children.filter((x) => typeof x !== 'string');
  assert.ok(html.indexOf(verify) < html.findIndex((x) => x.querySelector('.pat')), 'verification comes before patterns');
  const question = h.document.querySelector('.first-question');
  assert.ok(question, 'one relevant question is next to the leading pattern');
  assert.equal(question.parent, h.document.querySelector('.pat').parent);
  assert.match(question.textContent, /iron|haemoglobin|anaemia/i);
  await h.$('langHi').click();
  assert.match(h.document.querySelector('.verify-values').textContent, /हीमोग्लोबिन/);
  assert.match(h.document.querySelector('.verify-values').textContent, /आपकी रिपोर्ट से/);
  assert.match(h.document.querySelector('.first-question').textContent, /सवाल/);
  await h.clear();
  assert.equal(h.document.querySelector('.verify-values'), null);
  assert.equal(h.document.querySelector('.srcimg'), null);
});

test('verification lists only accepted values and identifies manual and confirmed provenance', async () => {
  const h = await mainHarness({ recognise: async () => conflictText + '\nFerritin 7 ng/mL' });
  await h.upload();
  assert.equal(h.document.querySelectorAll('.verify-value').length, 1, 'unconfirmed Hb must not acquire a value');
  const form = h.$('confForm');
  form.querySelector('input[value="13"]').checked = true;
  await form.fire('submit');
  assert.match(h.document.querySelector('.verify-values').textContent, /confirmed by you/);
  await h.manual('12.4');
  assert.equal(h.document.querySelector('.srcimg'), null);
  assert.equal(h.document.querySelectorAll('.verify-value').length, 1, 'absent ferritin is not inferred');
  assert.match(h.document.querySelector('.verify-values').textContent, /typed by you/);
  assert.doesNotMatch(h.document.querySelector('.verify-values').textContent, /Read from your report as/);
  await h.$('langHi').click();
  assert.match(h.document.querySelector('.verify-values').textContent, /आपने डाला/);
  assert.equal(h.document.querySelector('.srcimg'), null);
});

test('Clear cancels a sample still fetching its image', async () => {
  const response = deferred();
  let reads = 0;
  const h = await mainHarness({ fetch: () => response.promise, recognise: async () => { reads++; return 'Haemoglobin 8 g/dL'; } });
  const sample = h.sample();
  await flush();
  await h.clear();
  response.resolve({ ok: true, blob: async () => ({}) });
  await sample;
  assert.equal(reads, 0);
  assert.equal(h.created.length, 0);
  assert.equal(h.$('results').hidden, true);
  assert.equal(h.$('status').hidden, true);
});

test('Clear ignores stale OCR progress, completion and errors', async () => {
  for (const outcome of ['resolve', 'reject']) {
    const reading = deferred();
    let progress;
    const h = await mainHarness({ recognise: (_blob, callback) => { progress = callback; return reading.promise; } });
    await h.upload();
    assert.equal(typeof progress, 'function');
    await h.clear();
    progress({ status: 'recognizing text', progress: 0.8 });
    assert.equal(h.$('status').hidden, true);
    if (outcome === 'resolve') reading.resolve('Haemoglobin 8 g/dL'); else reading.reject(new Error('reader failed'));
    await flush();
    assert.equal(h.$('results').hidden, true);
    assert.equal(h.document.querySelector('.err'), null);
    assert.deepEqual(h.revoked, ['blob:test-1']);
  }
});

test('Clear during semantic import prevents the model download and status from restarting', async () => {
  const importing = deferred();
  let loads = 0;
  const semantic = { loadModel: async () => { loads++; }, buildMatcher: async () => ({ matchedLines: [] }) };
  const h = await mainHarness({ semantic, load: (path, module) => path === './semantic.js' ? importing.promise : Promise.resolve(module) });
  h.$('semOn').checked = true;
  await h.upload();
  await h.clear();
  importing.resolve(semantic);
  await flush();
  assert.equal(loads, 0, 'a cancelled report must not initiate a model download');
  assert.equal(h.$('status').hidden, true);
  assert.equal(h.$('results').hidden, true);
});

test('Clear during semantic model loading prevents matcher construction', async () => {
  const loading = deferred();
  let builds = 0;
  const h = await mainHarness({ semantic: { loadModel: () => loading.promise, buildMatcher: async () => { builds++; return { matchedLines: [] }; } } });
  h.$('semOn').checked = true;
  await h.upload();
  await h.clear();
  loading.resolve();
  await flush();
  assert.equal(builds, 0, 'a cancelled report must not start matching its text');
  assert.equal(h.$('status').hidden, true);
  assert.equal(h.$('results').hidden, true);
});

test('Clear during semantic matcher construction ignores its completion and failure', async () => {
  for (const outcome of ['resolve', 'reject']) {
    const building = deferred();
    const h = await mainHarness({ semantic: { loadModel: async () => {}, buildMatcher: () => building.promise } });
    h.$('semOn').checked = true;
    await h.upload();
    await h.clear();
    if (outcome === 'resolve') building.resolve({ matcher: () => null, matchedLines: ['Haemoglobin'] }); else building.reject(new Error('matching failed'));
    await flush();
    assert.equal(h.$('results').hidden, true);
    assert.equal(h.$('status').hidden, true);
    assert.equal(h.document.querySelector('.err'), null);
  }
});

test('the newest edited-text reanalysis wins when semantic work completes out of order', async () => {
  const builds = [];
  const h = await mainHarness({ semantic: { loadModel: async () => {}, buildMatcher: () => { const job = deferred(); builds.push(job); return job.promise; } } });
  await h.upload();
  h.$('semOn').checked = true;
  h.$('ocrText').value = 'Haemoglobin 8 g/dL';
  const older = h.$('reBtn').click();
  await flush();
  h.$('ocrText').value = 'Haemoglobin 14 g/dL';
  const newer = h.$('reBtn').click();
  await flush();
  assert.equal(builds.length, 2);
  builds[1].resolve({ matchedLines: [] });
  await newer;
  assert.match(h.document.querySelector('.val').textContent, /^14 /);
  builds[0].resolve({ matchedLines: [] });
  await older;
  assert.match(h.document.querySelector('.val').textContent, /^14 /);
  assert.equal(h.$('ocrText').value, 'Haemoglobin 14 g/dL');
});

test('manual entry releases the OCR image and loading status while cancelling the reader', async () => {
  const reading = deferred();
  let progress;
  const h = await mainHarness({ recognise: (_blob, callback) => { progress = callback; return reading.promise; } });
  await h.upload();
  await h.manual('13');
  assert.deepEqual(h.revoked, ['blob:test-1']);
  assert.equal(h.$('status').hidden, true);
  assert.equal(h.document.querySelector('.srcimg'), null);
  assert.match(h.document.querySelector('.val').textContent, /^13 /);
  progress({ status: 'recognizing text', progress: 0.9 });
  reading.resolve('Haemoglobin 8 g/dL');
  await flush();
  assert.equal(h.$('status').hidden, true);
  assert.match(h.document.querySelector('.val').textContent, /^13 /);
});

for (const [name, text] of [['conflicting', conflictText], ['rejected', 'Haemoglobin 4000 g/dL']]) {
  test(`the source image remains available when every reading is ${name}`, async () => {
    const h = await mainHarness({ recognise: async () => text });
    await h.upload();
    assert.equal(h.$('results').hidden, false);
    assert.equal(h.document.querySelector('.val'), null);
    const image = h.$('results').querySelector('.srcimg');
    assert.ok(image, 'the user needs the source image to verify disputed or unreadable values');
    assert.equal(image.getAttribute('src'), 'blob:test-1');
    assert.ok(h.$('ocrText'), 'the correction flow must remain available');
  });
}

test('an implausible conflict confirmation stays visibly unconfirmed', async () => {
  const h = await mainHarness({ recognise: async () => conflictText });
  await h.upload();
  const form = h.$('confForm');
  assert.ok(form);
  form.querySelector('input[value="other"]').checked = true;
  form.querySelector('input[data-other="hb"]').value = '4000';
  await form.fire('submit');
  assert.ok(h.$('confForm'), 'invalid confirmation must retain the unresolved choice');
  assert.match(visibleText(h), /Please confirm these numbers/);
  assert.equal(h.document.querySelector('.val'), null);
  const error = h.$('inputCard').querySelector('.err');
  assert.ok(error, 'invalid confirmation must explain that correction is needed');
  assert.equal(error.getAttribute('role'), 'alert');
  assert.match(error.textContent, /from .* to .*g\/dL.*unconfirmed/);
});

test('a valid conflict confirmation interprets the chosen number', async () => {
  const h = await mainHarness({ recognise: async () => conflictText });
  await h.upload();
  const form = h.$('confForm');
  form.querySelector('input[value="13"]').checked = true;
  await form.fire('submit');
  assert.equal(h.$('confForm'), null);
  assert.match(h.document.querySelector('.val').textContent, /^13 /);
  assert.equal(h.alerts.length, 0);
});

test('correcting an invalid conflict confirmation removes its obsolete validation error', async () => {
  const h = await mainHarness({ recognise: async () => conflictText });
  await h.upload();
  const form = h.$('confForm');
  form.querySelector('input[value="other"]').checked = true;
  const other = form.querySelector('input[data-other="hb"]');
  other.value = '4000';
  await form.fire('submit');
  assert.ok(h.$('inputCard').querySelector('.err'));
  other.value = '12.5';
  await form.fire('submit');
  assert.equal(h.$('inputCard').querySelector('.err'), null);
  assert.equal(h.$('confForm'), null);
  assert.match(h.document.querySelector('.val').textContent, /^12\.5 /);
});

test('invalid manual entries retain extraction scope and supported-test coverage', async () => {
  const h = await mainHarness();
  await h.manual('not-a-number');
  assert.equal(h.$('results').hidden, false);
  const error = h.$('results').querySelector('.err');
  assert.ok(error);
  assert.equal(error.getAttribute('role'), 'alert');
  assert.match(error.textContent, /Please fix these entries.*not-a-number/s);
  const coverage = h.$('results').querySelector('.chk-card');
  assert.ok(coverage, 'invalid manual input must still explain which supported tests were checked');
  assert.match(coverage.textContent, /Checked \d+ supported tests; found 0/);
  assert.match(coverage.textContent, /not an assessment of your whole report/);
  assert.match(coverage.textContent, /Supported tests not found/);
  assert.equal(h.document.querySelector('.val'), null);
});

test('report A cannot replace report B after Clear, including a late reader error', async () => {
  for (const outcome of ['resolve', 'reject']) {
    const older = deferred();
    let progress, calls = 0;
    const h = await mainHarness({ recognise: (_blob, callback) => {
      calls++;
      if (calls === 1) { progress = callback; return older.promise; }
      return Promise.resolve('Haemoglobin 14 g/dL');
    } });
    await h.upload();
    await h.clear();
    await h.upload();
    assert.match(h.document.querySelector('.val').textContent, /^14 /);
    progress({ status: 'recognizing text', progress: 0.9 });
    if (outcome === 'resolve') older.resolve('Haemoglobin 8 g/dL'); else older.reject(new Error('old report failed'));
    await flush();
    assert.match(h.document.querySelector('.val').textContent, /^14 /);
    assert.equal(h.document.querySelector('.srcimg').getAttribute('src'), 'blob:test-2');
    assert.deepEqual(h.revoked, ['blob:test-1']);
    assert.equal(h.$('status').hidden, true);
    assert.equal(h.$('inputCard').querySelector('.err'), null);
  }
});

test('switching completed OCR results to manual entry removes their image permanently', async () => {
  const h = await mainHarness();
  await h.upload();
  assert.ok(h.document.querySelector('.srcimg'));
  await h.manual('13');
  assert.equal(h.document.querySelector('.srcimg'), null);
  assert.deepEqual(h.revoked, ['blob:test-1']);
  await h.$('langHi').click();
  assert.equal(h.document.querySelector('.srcimg'), null, 'a rerender must not restore the released OCR image');
  await h.clear();
  assert.deepEqual(h.revoked, ['blob:test-1'], 'each object URL is released once');
});

test('Clear during edited-text model loading ignores a later rejection and preserves new manual results', async () => {
  const loading = deferred();
  let builds = 0;
  const h = await mainHarness({ semantic: { loadModel: () => loading.promise, buildMatcher: async () => { builds++; return { matchedLines: [] }; } } });
  await h.upload();
  h.$('semOn').checked = true;
  h.$('ocrText').value = 'Haemoglobin 8 g/dL';
  const reanalysis = h.$('reBtn').click();
  await flush();
  await h.clear();
  await h.manual('13');
  loading.reject(new Error('old download failed'));
  await reanalysis;
  assert.equal(builds, 0);
  assert.match(h.document.querySelector('.val').textContent, /^13 /);
  assert.equal(h.$('status').hidden, true);
  assert.equal(h.$('inputCard').querySelector('.err'), null);
  assert.doesNotMatch(visibleText(h), /AI boost unavailable/);
});

test('printed one-sided lab ranges display their operators and preserve generic badges', async () => {
  for (const [line, printed, status] of [
    ['Total cholesterol 200 mg/dL <200', '< 200', 'Borderline high'],
    ['Total cholesterol 200 mg/dL <=200', '≤ 200', 'Borderline high'],
    ['HDL cholesterol 50 mg/dL >50', '> 50', 'In range'],
    ['HDL cholesterol 50 mg/dL >=50', '≥ 50', 'In range'],
    ['Haemoglobin 120 g/L >=110', '≥ 11', 'In range'],
  ]) {
    const h = await mainHarness({ recognise: async () => line });
    await h.upload();
    assert.ok(h.document.querySelector('.rw'), line);
    assert.ok(h.document.querySelector('.rng').textContent.includes(`Your lab prints: ${printed}`), line);
    assert.equal(h.document.querySelector('.badge').textContent, status, line);
    assert.doesNotMatch(h.document.querySelector('.rng').textContent, /null|undefined/);
  }
});

test('a missing sample shows a local error without sending its error page to OCR', async () => {
  let reads = 0;
  const h = await mainHarness({ fetch: async () => ({ ok: false, blob: async () => ({}) }), recognise: async () => { reads++; return ''; } });
  await h.sample();
  assert.equal(reads, 0);
  assert.equal(h.created.length, 0);
  assert.equal(h.$('status').hidden, true);
  assert.match(h.$('inputCard').querySelector('.err').textContent, /Could not read that image/);
});

test('round 4 parser refusals and mixed-unit intervals reach the actual application', async () => {
  for (const text of ['Platelets 150 [10^6/L]', 'WBC 7 (10^3/mL)', 'Fasting glucose 20 (mmol per L)',
    'Haemoglobin 12.4 (banana unit)', 'Haemoglobin 14.6 g/dL 4.6 g/dL',
    'Haemoglobin 4.6 g/dL 14.6 g/dL', 'Haemoglobin 14.6 g/dL Previous: 46 g/L']) {
    const h = await mainHarness({ recognise: async () => text });
    await h.upload();
    assert.equal(h.document.querySelectorAll('.rw').length, 0, text);
    assert.match(visibleText(h), /Lines recognised but NOT used/, text);
    assert.ok(h.$('ocrText'), 'refused text remains editable');
    assert.ok(h.document.querySelector('.source-image'), 'source remains available');
  }
  for (const text of ['Oxygen Saturation 98 %', 'O2 Saturation 92 %', 'Saturation 24 %']) {
    const h = await mainHarness({ recognise: async () => text });
    await h.upload();
    assert.equal(h.document.querySelectorAll('.rw').length, 0, text);
    assert.match(visibleText(h), /not assessed/, text);
    assert.ok(visibleText(h).includes(text), text);
  }
  for (const text of ['Iron 100 ug/dL (10 - 30 umol/L)', 'Haemoglobin 12.4 g/dL (120 - 150 g/L)']) {
    const h = await mainHarness({ recognise: async () => text });
    await h.upload();
    assert.equal(h.document.querySelectorAll('.rw').length, 1, text);
    assert.equal(h.document.querySelector('.lab-note'), null, text);
  }
});

test('REVIEW5: non-fasting glucose and active B12 stay unassessed through the edited-text reanalysis', async () => {
  for (const [text, why] of [['Non-fasting glucose 130 mg/dL', /not stated to be a fasting test/],
    ['Non fasting blood sugar 130 mg/dL', /not stated to be a fasting test/],
    ['Active Vitamin B12 100 pmol/L', /active vitamin B12 \(holotranscobalamin\)/]]) {
    const h = await mainHarness({ recognise: async () => 'Haemoglobin 12.4 g/dL' });
    await h.upload();
    h.$('ocrText').value = text;
    await h.$('reBtn').click();
    const shown = visibleText(h);
    assert.equal(h.document.querySelectorAll('.rw').length, 0, text);
    assert.deepEqual(h.document.querySelectorAll('.pat h3').map((x) => x.textContent).filter((t) => /sugar|B12/i.test(t)), [], text);
    assert.doesNotMatch(shown, /diabetes range|Fasting glucose\s*[-—]|Vitamin B12\s*[-—]\s*Low/, text);
    assert.match(shown, /Lines recognised but NOT used/, text);
    assert.ok(shown.includes(text), text);
    assert.match(shown, why, text);
  }
  // Positive control through the same handler.
  const h = await mainHarness({ recognise: async () => 'Haemoglobin 12.4 g/dL' });
  await h.upload();
  h.$('ocrText').value = 'Fasting glucose 130 mg/dL';
  await h.$('reBtn').click();
  assert.equal(h.document.querySelectorAll('.rw').length, 1);
  assert.ok(h.document.querySelectorAll('.pat h3').map((x) => x.textContent).includes('Blood sugar in the diabetes range'));
});

test('4 Dec: urine and CSF results stay unassessed and cannot create an iron or sugar pattern', async () => {
  const h = await mainHarness({ recognise: async () => 'Haemoglobin 9.6 g/dL' });
  await h.upload();
  const text = 'Haemoglobin 9.6 g/dL\nUrine ferritin 7 ng/mL\nCSF Glucose Fasting 140 mg/dL';
  h.$('ocrText').value = text;
  await h.$('reBtn').click();
  const shown = visibleText(h);
  assert.equal(h.document.querySelectorAll('.rw').length, 1);
  const pats = h.document.querySelectorAll('.pat h3').map((x) => x.textContent);
  assert.ok(!pats.some((t) => /low iron|sugar/i.test(t)), pats.join(' | '));
  assert.match(shown, /Lines recognised but NOT used/);
  assert.ok(shown.includes('Urine ferritin 7 ng/mL') && shown.includes('CSF Glucose Fasting 140 mg/dL'));
  assert.match(shown, /not a blood sample/);
});

test('ECC review: a urine section heading and a Hindi specimen word keep glucose unassessed in the app', async () => {
  const h = await mainHarness({ recognise: async () => 'Haemoglobin 9.6 g/dL' });
  await h.upload();
  h.$('ocrText').value = 'COMPLETE BLOOD COUNT\nHaemoglobin 12.4 g/dL\nURINE EXAMINATION\nGlucose Fasting 140 mg/dL\nमूत्र Ferritin 7 ng/mL';
  await h.$('reBtn').click();
  const shown = visibleText(h);
  assert.equal(h.document.querySelectorAll('.rw').length, 1);
  assert.doesNotMatch(shown, /diabetes range|signs of low iron/);
  assert.match(shown, /under a urine|after a urine, CSF or body-fluid specimen line or section heading/);
  assert.match(shown, /not a blood sample \(urine, CSF/);
});
