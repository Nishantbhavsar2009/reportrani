import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import * as analytes from '../../src/analytes.js';
import * as parser from '../../src/parser.js';
import * as analysis from '../../src/analyze.js';
import * as samples from '../../src/samples.js';
import * as labRange from '../../src/lab-range.js';

// A deliberately small DOM for orchestration tests. The production HTML and entry
// point are executed; OCR/model imports are the only application code mocked.
const decode = (s) => s.replace(/&(?:amp|lt|gt|quot|#39);/g, (s) => ({ '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'" }[s]));
const voidTags = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'param', 'source', 'track', 'wbr']);

class Element {
  constructor(tag = 'document', attrs = {}) {
    this.tagName = tag;
    this.attrs = attrs;
    this.children = [];
    this.listeners = {};
    this.style = {};
    this.value = attrs.value || '';
    this.checked = 'checked' in attrs;
    this.hidden = 'hidden' in attrs;
    this.dataset = Object.fromEntries(Object.entries(attrs).filter(([k]) => k.startsWith('data-')).map(([k, v]) => [k.slice(5), v]));
    this.classList = {
      toggle: (name, on) => {
        const classes = new Set((this.attrs.class || '').split(/\s+/).filter(Boolean));
        if (on ?? !classes.has(name)) classes.add(name); else classes.delete(name);
        this.attrs.class = [...classes].join(' ');
      },
      add: (name) => this.classList.toggle(name, true),
      remove: (name) => this.classList.toggle(name, false),
    };
  }
  set className(value) { this.attrs.class = value; }
  get className() { return this.attrs.class || ''; }
  setAttribute(key, value) { this.attrs[key] = String(value); }
  getAttribute(key) { return this.attrs[key] ?? null; }
  appendChild(child) { child.parent = this; this.children.push(child); return child; }
  remove() { this.parent.children = this.parent.children.filter((child) => child !== this); }
  set textContent(value) { this.children = [String(value)]; }
  get textContent() { return this.children.map((child) => typeof child === 'string' ? child : child.textContent).join(''); }
  set innerHTML(html) {
    this.children = [];
    const stack = [this];
    for (const token of String(html).match(/<!--[^]*?-->|<[^>]+>|[^<]+/g) || []) {
      if (/^<!/.test(token)) continue;
      if (/^<\//.test(token)) { if (stack.length > 1) stack.pop(); continue; }
      if (!token.startsWith('<')) { stack.at(-1).children.push(decode(token)); continue; }
      const tag = token.match(/^<([\w-]+)/)?.[1];
      if (!tag) continue;
      const attrs = {};
      const raw = token.slice(tag.length + 1).replace(/\/?\s*>$/, '');
      for (const match of raw.matchAll(/([\w:-]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g)) attrs[match[1]] = decode(match[2] ?? match[3] ?? match[4] ?? '');
      const child = stack.at(-1).appendChild(new Element(tag, attrs));
      if (!voidTags.has(tag) && !/\/>$/.test(token)) stack.push(child);
    }
  }
  matches(selector) {
    const tag = selector.match(/^[\w-]+/)?.[0];
    if (tag && tag !== this.tagName) return false;
    const id = selector.match(/#([\w-]+)/)?.[1];
    if (id && this.attrs.id !== id) return false;
    const className = selector.match(/\.([\w-]+)/)?.[1];
    if (className && !this.className.split(/\s+/).includes(className)) return false;
    for (const [, key, value] of selector.matchAll(/\[([\w-]+)(?:="([^"]*)")?\]/g)) {
      if (!(key in this.attrs) || (value !== undefined && this.attrs[key] !== value)) return false;
    }
    return !selector.includes(':checked') || this.checked;
  }
  querySelectorAll(selector) {
    const parts = selector.trim().split(/\s+/);
    const found = [];
    const walk = (node) => {
      for (const child of node.children) {
        if (typeof child === 'string') continue;
        if (child.matches(parts.at(-1))) {
          let ancestor = child.parent;
          let part = parts.length - 2;
          while (part >= 0 && ancestor) {
            if (ancestor.matches(parts[part])) part--;
            ancestor = ancestor.parent;
          }
          if (part < 0) found.push(child);
        }
        walk(child);
      }
    };
    walk(this);
    return found;
  }
  querySelector(selector) { return this.querySelectorAll(selector)[0] || null; }
  addEventListener(type, fn) { (this.listeners[type] ||= []).push(fn); }
  async fire(type, extra = {}) {
    const event = { target: this, preventDefault() {}, ...extra };
    const handlers = [this[`on${type}`], ...(this.listeners[type] || [])].filter(Boolean);
    await Promise.all(handlers.map((handler) => handler(event)));
  }
  click() { return this.fire('click'); }
  scrollIntoView() {}
}

export function deferred() {
  let resolve, reject;
  const promise = new Promise((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
}

export async function flush() { for (let n = 0; n < 20; n++) await Promise.resolve(); }

export async function mainHarness({ recognise = async () => 'Haemoglobin 12 g/dL', semantic, load, fetch = async () => ({ ok: true, blob: async () => ({}) }) } = {}) {
  const document = new Element();
  document.innerHTML = await readFile(new URL('../../index.html', import.meta.url), 'utf8');
  document.documentElement = document.querySelector('html');
  document.getElementById = (id) => document.querySelector(`#${id}`);
  document.createElement = (tag) => new Element(tag);
  const revoked = [], created = [], alerts = [];
  const imports = { ...analytes, ...parser, ...analysis, ...samples, ...labRange };
  const modules = {
    './ocr.js': { recognise },
    './semantic.js': semantic || { loadModel: async () => {}, buildMatcher: async () => ({ matcher: () => null, matchedLines: [] }) },
  };
  const source = (await readFile(new URL('../../src/main.js', import.meta.url), 'utf8'))
    .replace(/^import \{ ([^}]+) \} from '[^']+';$/gm, 'const { $1 } = __imports;')
    .replace(/import\.meta\.env/g, '__env')
    .replace(/\bimport\(/g, '__load(');
  const context = vm.createContext({
    document, __imports: imports, __env: { BASE_URL: '/' },
    __load: (path) => load ? load(path, modules[path]) : Promise.resolve(modules[path]),
    fetch, alert: (message) => alerts.push(message),
    console: { error() {} }, window: { print() {}, scrollTo() {} },
    URL: {
      createObjectURL: (blob) => { const url = `blob:test-${created.length + 1}`; created.push({ url, blob }); return url; },
      revokeObjectURL: (url) => revoked.push(url),
    },
  });
  vm.runInContext(source, context, { filename: 'src/main.js' });
  const $ = (id) => document.getElementById(id);
  return {
    document, $, revoked, created, alerts,
    async upload() { await $('file').fire('change', { target: { files: [{ type: 'image/png' }] } }); await flush(); },
    async clear() { await $('clearTop').click(); await flush(); },
    async manual(value = '13') { document.querySelector('#manualForm input[data-id="hb"]').value = value; await $('manualGo').click(); await flush(); },
    async sample() { await document.querySelector('.sample').click(); await flush(); },
  };
}
