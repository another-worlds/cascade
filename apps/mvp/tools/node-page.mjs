// The built page in Node, without a browser and without a graphics card: the
// real core (wasm), the real game, a DOM and a WebGL context that only nod.
// Everything `window.__mvp` does works, except pictures. For bots that check
// rules, ways and stories: no browser slot, faster than real time.
//
//   import {openNodePage} from './node-page.mjs';
//   const page = await openNodePage('target/gp-dist', '?debug&fixed=1');
//   const r = await page.evaluate((a) => __mvp.debug.jump(a), 'prison-cell');
//   page.errors — what the page wrote as errors.
import {readFile} from 'node:fs/promises';
import {pathToFileURL, fileURLToPath} from 'node:url';
import {resolve, join} from 'node:path';

const nop = () => {};
/** An object that answers anything: calls return undefined, unknown fields are functions. */
const yes = (own = {}) => new Proxy(own, {get: (t, k) => (k in t ? t[k] : typeof k === 'symbol' ? undefined : (t[k] = nop)), set: (t, k, v) => { t[k] = v; return true; }});

// ---------- the drawing contexts ----------

function context2d(canvas) {
  const px = (c) => Number(/([\d.]+)px/.exec(c.font)?.[1] ?? 10);
  const grad = () => ({addColorStop: nop});
  const c = yes({
    canvas, font: '10px sans-serif', fillStyle: '#000', strokeStyle: '#000', lineWidth: 1, globalAlpha: 1, textAlign: 'start', textBaseline: 'alphabetic',
    measureText: (s) => { const p = px(c), w = String(s).length * p * 0.56; return {width: w, actualBoundingBoxAscent: p * 0.72, actualBoundingBoxDescent: p * 0.2, actualBoundingBoxLeft: 0, actualBoundingBoxRight: w, fontBoundingBoxAscent: p * 0.9, fontBoundingBoxDescent: p * 0.25}; },
    getImageData: (x, y, w, h) => ({width: w, height: h, data: new Uint8ClampedArray(w * h * 4)}),
    createImageData: (w, h) => ({width: w, height: h, data: new Uint8ClampedArray(w * h * 4)}),
    createLinearGradient: grad, createRadialGradient: grad, createConicGradient: grad, createPattern: () => ({setTransform: nop}),
    getTransform: () => ({a: 1, b: 0, c: 0, d: 1, e: 0, f: 0}), isPointInPath: () => false, getLineDash: () => [],
  });
  return c;
}
function contextGL(canvas) {
  const ids = new Map(), names = new Map();
  const id = (k) => { if (!ids.has(k)) { const n = 40000 + ids.size; ids.set(k, n); names.set(n, k); } return ids.get(k); };
  const BIG = {MAX_TEXTURE_SIZE: 16384, MAX_CUBE_MAP_TEXTURE_SIZE: 16384, MAX_3D_TEXTURE_SIZE: 2048, MAX_ARRAY_TEXTURE_LAYERS: 2048, MAX_TEXTURE_IMAGE_UNITS: 32, MAX_VERTEX_TEXTURE_IMAGE_UNITS: 32, MAX_COMBINED_TEXTURE_IMAGE_UNITS: 64, MAX_VERTEX_ATTRIBS: 16, MAX_VERTEX_UNIFORM_VECTORS: 4096, MAX_FRAGMENT_UNIFORM_VECTORS: 1024, MAX_VARYING_VECTORS: 30, MAX_SAMPLES: 4, MAX_UNIFORM_BUFFER_BINDINGS: 72, MAX_DRAW_BUFFERS: 8, MAX_COLOR_ATTACHMENTS: 8, MAX_TEXTURE_MAX_ANISOTROPY_EXT: 16};
  const own = {
    canvas, drawingBufferWidth: canvas.width, drawingBufferHeight: canvas.height, drawingBufferColorSpace: 'srgb',
    getContextAttributes: () => ({alpha: false, depth: true, stencil: false, antialias: true, premultipliedAlpha: true, preserveDrawingBuffer: true}), isContextLost: () => false,
    getParameter: (p) => { const k = names.get(p) ?? ''; if (k === 'VERSION') return 'WebGL 2.0 (nobody draws)'; if (k === 'SHADING_LANGUAGE_VERSION') return 'WebGL GLSL ES 3.00'; if (k === 'VIEWPORT' || k === 'SCISSOR_BOX') return [0, 0, canvas.width, canvas.height]; if (/RENDERER|VENDOR/.test(k)) return 'none'; return BIG[k] ?? 0; },
    getShaderPrecisionFormat: () => ({rangeMin: 127, rangeMax: 127, precision: 23}), getSupportedExtensions: () => [], getExtension: () => gl,
    getShaderParameter: () => true, getProgramParameter: (p, k) => (/ACTIVE_/.test(names.get(k) ?? '') ? 0 : true), getShaderInfoLog: () => '', getProgramInfoLog: () => '', getShaderSource: () => '', getError: () => 0,
    // The texts of the programs go to `globalThis.__programs`, if somebody asks for them (tools/shaders.mjs).
    createShader: (t) => ({kind: names.get(t)}), shaderSource: (o, text) => { if (globalThis.__programs) o.text = text; }, attachShader: (p, o) => { if (globalThis.__programs) (p.shaders ??= []).push(o); }, linkProgram: (p) => { globalThis.__programs?.push(p.shaders); },
    checkFramebufferStatus: () => id('FRAMEBUFFER_COMPLETE'), getAttribLocation: () => 0, getUniformLocation: () => ({}), getUniformBlockIndex: () => 0, clientWaitSync: () => id('ALREADY_SIGNALED'), getSyncParameter: () => id('SIGNALED'), getBufferSubData: nop, readPixels: nop, getActiveUniform: () => ({name: 'none', type: 0, size: 1}), getActiveAttrib: () => ({name: 'none', type: 0, size: 1}),
  };
  const gl = new Proxy(own, {get: (t, k) => {
    if (typeof k === 'symbol') return undefined;
    if (k in t) return t[k];
    if (/^[A-Z][A-Z0-9_]*$/.test(k)) return id(k);
    if (/^create/.test(k) || k === 'fenceSync') return (t[k] = () => ({}));
    return (t[k] = nop);
  }, set: (t, k, v) => { t[k] = v; return true; }});
  return gl;
}

// ---------- the document ----------

class El {
  constructor(tag = 'div') { this.tagName = tag.toUpperCase(); this.children = []; this.parentNode = null; this.style = yes({setProperty: nop, removeProperty: nop}); this.dataset = {}; this.on = {}; this.attrs = {}; this.textContent = ''; this.innerHTML = ''; this.value = ''; this.hidden = false; this.scrollTop = 0; this.cls = new Set(); const c = this.cls; this.classList = {add: (...a) => a.forEach((x) => c.add(x)), remove: (...a) => a.forEach((x) => c.delete(x)), toggle: (x, f) => { const v = f ?? !c.has(x); if (v) c.add(x); else c.delete(x); return v; }, contains: (x) => c.has(x)}; }
  get className() { return [...this.cls].join(' '); } set className(v) { this.cls.clear(); for (const x of String(v).split(/\s+/)) if (x) this.cls.add(x); }
  get firstChild() { return this.children[0] ?? null; } get childNodes() { return this.children; } get parentElement() { return this.parentNode; }
  get offsetWidth() { return 100; } get offsetHeight() { return 20; } get clientWidth() { return 1920; } get clientHeight() { return 1080; } get isConnected() { return true; }
  append(...a) { for (const x of a) this.appendChild(x); }
  appendChild(x) { if (x instanceof El) { x.remove(); x.parentNode = this; this.children.push(x); } return x; }
  prepend(...a) { for (const x of a.reverse()) if (x instanceof El) { x.remove(); x.parentNode = this; this.children.unshift(x); } }
  insertBefore(x, b) { x.remove?.(); const i = this.children.indexOf(b); x.parentNode = this; this.children.splice(i < 0 ? this.children.length : i, 0, x); return x; }
  removeChild(x) { const i = this.children.indexOf(x); if (i >= 0) this.children.splice(i, 1); x.parentNode = null; return x; }
  remove() { this.parentNode?.removeChild(this); }
  replaceChildren(...a) { for (const x of this.children) x.parentNode = null; this.children = []; this.append(...a); }
  contains(x) { for (let p = x; p; p = p.parentNode) if (p === this) return true; return false; }
  setAttribute(k, v) { this.attrs[k] = String(v); } getAttribute(k) { return this.attrs[k] ?? null; } removeAttribute(k) { delete this.attrs[k]; } hasAttribute(k) { return k in this.attrs; }
  addEventListener(k, f) { (this.on[k] ??= []).push(f); } removeEventListener(k, f) { this.on[k] = (this.on[k] ?? []).filter((x) => x !== f); }
  dispatchEvent(e) { const o = Object.assign({target: this, currentTarget: this, preventDefault: nop, stopPropagation: nop}, e); for (const f of this.on[e.type] ?? []) f.call(this, o); this[`on${e.type}`]?.(o); return true; }
  click() { this.dispatchEvent({type: 'click'}); }
  focus() {} blur() {} scrollIntoView() {} scrollTo() {} animate() { return {finished: Promise.resolve(), cancel: nop}; } requestPointerLock() {} setPointerCapture() {} releasePointerCapture() {}
  getBoundingClientRect() { return {left: 0, top: 0, width: 100, height: 20, right: 100, bottom: 20, x: 0, y: 0}; }
  matches(s) { return s.split(',').some((q) => { q = q.trim(); return q[0] === '.' ? this.cls.has(q.slice(1)) : q[0] === '#' ? this.id === q.slice(1) : this.tagName === q.toUpperCase(); }); }
  querySelectorAll(s) { const out = []; const go = (e) => { for (const c of e.children) { if (c.matches(s)) out.push(c); go(c); } }; go(this); return out; }
  querySelector(s) { return this.querySelectorAll(s)[0] ?? null; }
  closest(s) { for (let p = this; p; p = p.parentNode) if (p.matches?.(s)) return p; return null; }
}
class CanvasEl extends El {
  constructor() { super('canvas'); this.width = 300; this.height = 150; this.ctx = null; }
  getContext(kind) { return (this.ctx ??= kind === '2d' ? context2d(this) : contextGL(this)); }
  toDataURL() { return 'data:image/png;base64,'; } toBlob(f) { f(new Blob([])); } transferToImageBitmap() { return new BitmapEl(this.width, this.height); } convertToBlob() { return Promise.resolve(new Blob([])); }
}
class ImageEl extends El {
  constructor(w = 0, h = 0) { super('img'); this.width = w || 4; this.height = h || 4; this.complete = true; this.naturalWidth = 4; this.naturalHeight = 4; }
  get src() { return this.url; } set src(v) { this.url = v; queueMicrotask(() => this.dispatchEvent({type: 'load'})); } decode() { return Promise.resolve(); }
}
class BitmapEl { constructor(w = 4, h = 4) { this.width = w; this.height = h; } close() {} }

let stubs = null;
function install(dist, query) {
  const set = (k, v) => Object.defineProperty(globalThis, k, {value: v, writable: true, configurable: true, enumerable: true});
  set('location', {href: pathToFileURL(join(dist, 'index.html')).href + query, search: query, origin: 'file://', protocol: 'file:', host: '', pathname: '/index.html', hash: '', reload: nop});
  if (stubs) return stubs;
  const errors = [], events = new El('window');
  const make = (t) => (t === 'canvas' ? new CanvasEl() : t === 'img' ? new ImageEl() : new El(t));
  const doc = Object.assign(new El('document'), {createElement: make, createElementNS: (_, t) => make(t), createTextNode: (s) => Object.assign(new El('text'), {textContent: s}), getElementById: () => null, body: new El('body'), head: new El('head'), documentElement: new El('html'), pointerLockElement: null, activeElement: null, hidden: false, visibilityState: 'visible', exitPointerLock: nop, fonts: {load: () => Promise.resolve([]), ready: Promise.resolve(), add: nop, check: () => true}});
  set('window', globalThis); set('self', globalThis); set('document', doc);
  set('addEventListener', (k, f) => events.addEventListener(k, f)); set('removeEventListener', (k, f) => events.removeEventListener(k, f)); set('dispatchEvent', (e) => events.dispatchEvent(e));
  const kept = new Map(); set('localStorage', {getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, String(v)), removeItem: (k) => kept.delete(k), clear: () => kept.clear()});
  set('requestAnimationFrame', (f) => setTimeout(() => f(performance.now()), 16)); set('cancelAnimationFrame', (t) => clearTimeout(t)); set('requestIdleCallback', (f) => setTimeout(() => f({timeRemaining: () => 50, didTimeout: false}), 0));
  set('innerWidth', 1920); set('innerHeight', 1080); set('devicePixelRatio', 1); set('screen', {width: 1920, height: 1080}); set('matchMedia', () => ({matches: false, addEventListener: nop, addListener: nop}));
  set('HTMLElement', El); set('HTMLCanvasElement', CanvasEl); set('HTMLImageElement', ImageEl); set('HTMLVideoElement', class {}); set('Image', ImageEl); set('ImageBitmap', BitmapEl); set('OffscreenCanvas', class extends CanvasEl { constructor(w, h) { super(); this.width = w; this.height = h; } });
  set('ImageData', class { constructor(a, b, c) { if (typeof a === 'number') { this.width = a; this.height = b; this.data = new Uint8ClampedArray(a * b * 4); } else { this.data = a; this.width = b; this.height = c ?? a.length / 4 / b; } } });
  const Path2D = class {}; for (const k of ['moveTo', 'lineTo', 'closePath', 'rect', 'roundRect', 'arc', 'ellipse', 'arcTo', 'quadraticCurveTo', 'bezierCurveTo', 'addPath']) Path2D.prototype[k] = nop;
  set('Path2D', Path2D); set('DOMMatrix', class { constructor(m = [1, 0, 0, 1, 0, 0]) { [this.a, this.b, this.c, this.d, this.e, this.f] = m; } }); set('createImageBitmap', async () => new BitmapEl()); set('ResizeObserver', class { observe() {} disconnect() {} unobserve() {} });
  set('WebGL2RenderingContext', class {}); set('WebGLRenderingContext', class {});
  const was = globalThis.fetch;
  set('fetch', async (u, o) => {
    const s = new URL(String(u?.url ?? u), globalThis.location.href).href;
    if (s.startsWith('file:')) return new Response(await readFile(fileURLToPath(s.split('?')[0])), {headers: {'Content-Type': s.includes('.wasm') ? 'application/wasm' : 'application/octet-stream'}});
    if (s.startsWith('blob:') || s.startsWith('data:')) return new Response(new Uint8Array(0));
    return was(u, o);
  });
  const say = console.error;
  console.error = (...a) => { const s = a.map((x) => x?.stack ?? String(x)).join(' '); if (!/Program Info Log/.test(s)) errors.push(s.slice(0, 900)); if (process.env.LOUD) say(...a); };
  const warn = console.warn; console.warn = (...a) => { if (process.env.LOUD) warn(...a); };
  process.on('unhandledRejection', (e) => errors.push(String(e?.stack ?? e).slice(0, 900)));
  return (stubs = {errors, doc, events});
}

let opened = 0, last = null, handed = false, clean = true, keeps = false;
/** The next bot of this process (many.mjs) may take the page of the one before, its world as on the first second; `fresh`: it needs a page of its own. */
export function nextBot(fresh = false) { handed = !fresh; clean = true; keeps = true; }
/**
 * The core lives in one piece of memory. A copy of it, taken when the page has opened, is the whole world:
 * money, things, crimes, people. Put back, it is the first second again. What the page itself remembers beside
 * it is put right by hand: its clock, the last fact it has heard, its counters.
 */
async function firstSecond(dir) {
  const {memory} = await (await import(pathToFileURL(join(dir, 'pkg/cascade_web.js')).href)).default(), M = globalThis.__mvp, {g} = M.game, W = M.work.W;
  const was = new Uint8Array(memory.buffer).slice(), t = g.t, seq = W.lastSeq;
  // On one's feet, nothing open, nothing in the hands.
  const calm = () => { M.debug?.jump('city-court'); M.advance(0.5); };
  return () => {
    calm(); // still in the old world: what the page held of it, it puts down there
    new Uint8Array(memory.buffer).set(was);
    g.t = t; W.lastSeq = seq; W.newFacts.length = 0; W.log.length = 0; W.ledger.length = 0;
    if (M.region) M.region.log.length = 0;
    localStorage.clear();
    W.refresh(); M.region?.refresh();
    calm();
    W.lastSeq = Math.max(seq, W.st.facts?.at(-1)?.seq ?? 0);
  };
}
/** The page of a build folder; a second one replaces `window.__mvp`. */
export async function openNodePage(dist, query = '?debug&fixed=1') {
  const dir = resolve(dist), key = [dir, ...[...new URLSearchParams(query)].map((x) => x.join('=')).sort()].join('|'), take = handed && last?.key === key;
  handed = false; // whoever opens a second one himself wants a new one
  if (take) {
    const M = globalThis.__mvp;
    M.input(Object.fromEntries([...M.game.g.keys].map((k) => [k, false]))); M.autopilot.stop();
    last.rewind();
    // What the page has counted so far is not of the next bot.
    const c = M.game.g.checks; for (const k in c) if (typeof c[k] === 'number') c[k] = 0; else if (Array.isArray(c[k])) c[k].length = 0;
    M.game.g.warps = 0;
    last.page.errors.length = 0; clean = false;
    return last.page;
  }
  last = null;
  const s = install(dir, query);
  if (clean) s.errors.length = 0; // of a page that the same bot opens again they stay
  clean = false;
  globalThis.__mvpReady = false;
  s.doc.body.replaceChildren();
  await import(pathToFileURL(join(dir, 'main.js')).href + `?n=${++opened}`);
  if (!globalThis.__mvpReady) throw new Error('the page did not get ready');
  const page = {
    errors: s.errors, node: true,
    evaluate: async (f, a) => (typeof f === 'string' ? (0, eval)(f) : f(a)),
    async close() {},
  };
  last = keeps ? {key, page, rewind: await firstSecond(dir)} : null;
  return page;
}
