import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { mainHarness } from './helpers/main-harness.js';

const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
const decode = (s) => s.replace(/&amp;/g, '&');

test('static first-paint hero text in index.html matches the English UI strings (no layout shift, no drift)', async () => {
  const h = await mainHarness();
  for (const id of ['h1', 'lead', 'demoBtn', 'demoNote', 'howTitle', 'how1t', 'how1', 'how2t', 'how2', 'how3t', 'how3', 'privBadge']) {
    const m = html.match(new RegExp(`id="${id}"[^>]*>([^<]+)<`));
    assert.ok(m, `${id} has static text in index.html`);
    assert.equal(decode(m[1]), h.$(id).textContent, `${id} static text equals the rendered English string`);
  }
});

test('index.html carries description, social preview and theme tags', () => {
  for (const tag of ['name="description"', 'property="og:title"', 'property="og:description"', 'property="og:image"', 'property="og:image:alt"', 'name="twitter:card"', 'name="theme-color"', 'rel="canonical"']) {
    assert.ok(html.includes(tag), `missing ${tag}`);
  }
  assert.match(html, /<html lang="en">/);
  assert.match(html, /id="langHi"[^>]*lang="hi"/, 'the Hindi toggle label is marked as Hindi');
});

test('switching to Hindi sets the document language', async () => {
  const h = await mainHarness();
  await h.$('langHi').click();
  assert.equal(h.document.documentElement.lang, 'hi');
  await h.$('langEn').click();
  assert.equal(h.document.documentElement.lang, 'en');
});

test('English and Hindi hero distinguish confirmation from refusal with editable text', async () => {
  const h = await mainHarness();
  assert.match(h.$('how3').textContent, /confirm/);
  assert.match(h.$('how3').textContent, /unknown units.*implausible.*multiple measurements.*not interpreted.*edit/i);
  await h.$('langHi').click();
  assert.match(h.$('how3').textContent, /पुष्टि/);
  assert.match(h.$('how3').textContent, /अज्ञात यूनिट.*असंभव.*एक से अधिक.*व्याख्या नहीं.*सुधार/);
});

test('sample cards use small thumbnails with decorative alt; OCR text box is labelled; source links are descriptive', async () => {
  const h = await mainHarness({ recognise: async () => 'Haemoglobin 9.6 g/dL\nFerritin 7 ng/mL' });
  for (const img of h.document.querySelectorAll('.sample img')) {
    assert.match(img.getAttribute('src'), /^\/samples\/thumbs\/sample-[a-z]+\.jpg$/);
    assert.equal(img.getAttribute('alt'), '', 'thumbnail is decorative; the button text names the sample');
  }
  await h.upload();
  const preview = h.document.querySelector('.source-preview');
  assert.equal(preview.getAttribute('tabindex'), '0', 'scrollable source image can be reached with a keyboard');
  assert.equal(preview.getAttribute('role'), 'region');
  assert.ok(preview.getAttribute('aria-label'), 'source comparison has an accessible name');
  const ta = h.$('ocrText');
  assert.ok(ta, 'OCR text box rendered');
  assert.ok((ta.getAttribute('aria-label') || '').startsWith('What the reader saw'), 'OCR text box has an accessible name');
  const links = h.document.querySelectorAll('.src-list a');
  assert.ok(links.length > 0, 'sources listed');
  for (const a of links) assert.notEqual(a.textContent.trim().toLowerCase(), 'link', 'link text names the source');
});
