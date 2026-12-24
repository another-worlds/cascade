// Measure the grey scene «Первый день» without a GPU: load the page script in Node
// with a stub DOM and a stub renderer that does what WebGLRenderer does on the CPU
// (matrix update, frustum culling, render list) and counts draw calls, shadow
// draw calls, triangles and instances. Then time the page's own frame loop.
//
// Usage (from apps/greybox, after npm ci):
//   node measure.mjs day1.html node_modules/three/build/three.module.js
// DPR=2 counts at a 1920 × 1080 image, as on a 4K screen. CHECK=1 adds a walk and an aim check, to compare two versions of the page.
// The numbers are what the page asks of the GPU, not frames per second: there is no GPU here.
//
// CASCADE_PKG=DIR loads the real core from DIR (cascade_web.js and cascade_web_bg.wasm, made by
// apps/sim2d/build.sh). Then a core that does not load fails the run, even though the page itself
// only shows a message. ROUTE=1 (needs CASCADE_PKG) walks the route of the day with route.mjs and
// checks the rules BODY and WORLD on every step; MECHANIC=1 hires the mechanic instead. Any error in the page fails the run: the exit
// code is not 0.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const [pagePath, threePath] = process.argv.slice(2);
const REAL = await import(pathToFileURL(threePath).href);

// ---------- stub DOM ----------
function chain() {
  const f = function () { return p; };
  const store = {};
  const p = new Proxy(f, {
    get(t, k) {
      if (k in store) return store[k];
      if (k === Symbol.toPrimitive) return () => '';
      if (k === 'then') return undefined;
      if (k === 'measureText') return s => ({width: 7 * String(s).length});
      if (k === 'clientWidth') return 1280;
      if (k === 'clientHeight') return 720;
      if (k === 'width' || k === 'height') return store[k] ?? 256;
      if (k === 'classList') return {add() {}, remove() {}, toggle() {}, contains() { return false; }};
      if (k === 'style' || k === 'dataset') return (store[k] = store[k] || {});
      if (k === 'hidden') return false;
      if (k === 'textContent' || k === 'innerHTML' || k === 'value') return '';
      return p;
    },
    set(t, k, v) { store[k] = v; return true; },
    apply() { return p; }
  });
  return p;
}
const el = () => {
  const e = chain();
  return e;
};
let domWrites = 0;
const elements = new Map();
globalThis.document = {
  querySelector: s => { if (!elements.has(s)) elements.set(s, el()); return elements.get(s); },
  getElementById: s => globalThis.document.querySelector('#' + s),
  createElement: () => el(),
  addEventListener() {}, exitPointerLock() {}, pointerLockElement: null, body: el()
};
globalThis.window = globalThis;
globalThis.devicePixelRatio = Number(process.env.DPR) || 1;
// The page must never leave itself (WORLD-4): navigation or a reload fails the run.
const pageUrl = pathToFileURL(path.resolve(pagePath)).href;
globalThis.location = Object.freeze({
  search: process.env.SEARCH || '', href: pageUrl,
  reload() { throw new Error('WORLD-4: the page tried to reload itself'); },
  assign() { throw new Error('WORLD-4: the page tried to open another page'); },
  replace() { throw new Error('WORLD-4: the page tried to open another page'); },
});
globalThis.addEventListener = () => {};
globalThis.matchMedia = () => ({matches: false, addEventListener() {}});
let frameCb = null;
globalThis.requestAnimationFrame = cb => { frameCb = cb; return 1; };

// ---------- stub renderer ----------
const stats = {draws: 0, shadowDraws: 0, tris: 0, instances: 0, lines: 0, objects: 0};
const frustum = new REAL.Frustum(), m4 = new REAL.Matrix4(), sphere = new REAL.Sphere();
function visible(o, fr) {
  if (!o.frustumCulled) return true;
  if (o.isSprite) { sphere.center.set(0, 0, 0); sphere.radius = 0.7071; sphere.applyMatrix4(o.matrixWorld); return fr.intersectsSphere(sphere); }
  if (o.isInstancedMesh) { if (o.boundingSphere === null) o.computeBoundingSphere(); sphere.copy(o.boundingSphere).applyMatrix4(o.matrixWorld); return fr.intersectsSphere(sphere); }
  const g = o.geometry; if (!g.boundingSphere) g.computeBoundingSphere();
  sphere.copy(g.boundingSphere).applyMatrix4(o.matrixWorld);
  return fr.intersectsSphere(sphere);
}
function trisOf(o) {
  const g = o.geometry; if (!g) return 0;
  const n = g.index ? g.index.count : g.attributes.position.count;
  const drawn = Math.min(n, g.drawRange.count);
  return o.isMesh ? drawn / 3 : 0;
}
class StubRenderer {
  constructor() { this.domElement = el(); this.shadowMap = {}; }
  setPixelRatio(r) { this.ratio = r; } getPixelRatio() { return this.ratio ?? 1; }
  setSize(w, h) { globalThis.__drawSize = [Math.round(w * this.getPixelRatio()), Math.round(h * this.getPixelRatio())]; }
  // a second view into a texture (the wrist's map) is not the frame: it is not counted here
  setRenderTarget(t) { this.target = t; } getRenderTarget() { return this.target ?? null; }
  setClearColor() {} getClearColor(c) { return c; } getClearAlpha() { return 1; } clear() {}
  render(scene, camera) {
    if (this.target) return;
    globalThis.__scene = scene; globalThis.__camera = camera;
    scene.updateMatrixWorld();
    camera.updateMatrixWorld();
    m4.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    frustum.setFromProjectionMatrix(m4);
    let draws = 0, tris = 0, inst = 0, lines = 0, objects = 0;
    const casters = [];
    scene.traverseVisible(o => {
      if (!(o.isMesh || o.isLine || o.isSprite || o.isPoints)) return;
      objects++;
      // as WebGLShadowMap: a caster is tested against the shadow camera's layers, not the view's
      if (o.castShadow && o.isMesh) casters.push(o);
      if (!o.layers.test(camera.layers)) return;
      if (!visible(o, frustum)) return;
      const groups = Array.isArray(o.material) ? o.geometry.groups.length : 1;
      draws += groups;
      if (o.isLine) lines++;
      const n = o.isInstancedMesh ? o.count : 1;
      inst += o.isInstancedMesh ? o.count : 0;
      tris += trisOf(o) * n;
    });
    // shadow pass: each light with castShadow draws the casters inside its camera
    let sdraws = 0;
    scene.traverseVisible(o => {
      if (!(o.isLight && o.castShadow && o.shadow)) return;
      const sc = o.shadow.camera;
      sc.position.setFromMatrixPosition(o.matrixWorld);
      const tp = o.target ? new REAL.Vector3().setFromMatrixPosition(o.target.matrixWorld) : new REAL.Vector3();
      sc.lookAt(tp); sc.updateMatrixWorld();
      const sf = new REAL.Frustum().setFromProjectionMatrix(new REAL.Matrix4().multiplyMatrices(sc.projectionMatrix, sc.matrixWorldInverse));
      for (const c of casters) if (c.layers.test(sc.layers) && visible(c, sf)) { sdraws++; tris += trisOf(c) * (c.isInstancedMesh ? c.count : 1); }
    });
    Object.assign(stats, {draws, shadowDraws: sdraws, tris, instances: inst, lines, objects});
  }
}
const THREE = {...REAL, WebGLRenderer: StubRenderer};

// ---------- load the page ----------
const html = fs.readFileSync(pagePath, 'utf8');
const mods = [...html.matchAll(/<script type="module">([\s\S]*?)<\/script>/g)];
let src = mods[mods.length - 1][1]
  .replace(/^import \* as THREE from .*$/m, '')
  .replace(/^import init, \{[^}]*\} from .*$/m, '');
// Modules beside the page (ADR 0030) are imported at the top of the wrapper, next to this file.
const near = src.match(/^import .* from '\.\/[^']+\.mjs';$/gm) || [];
for (const line of near) src = src.replace(line, '');
const tmp = path.join(path.dirname(fileURLToPath(import.meta.url)), `.measure-page-${process.pid}.mjs`); // two measures may run side by side
fs.writeFileSync(tmp, `${near.join('\n')}\nexport default async function(THREE, init, Demo, DayWorld, ServiceHall) {\n${src}\n}\n`);
const page = (await import(pathToFileURL(tmp).href + '?' + Date.now())).default;
const t0 = performance.now();
let coreError = null;
if (process.env.CASCADE_PKG) {
  const pkg = path.resolve(process.env.CASCADE_PKG);
  const core = await import(pathToFileURL(path.join(pkg, 'cascade_web.js')).href);
  const init = async () => {
    try { return await core.default({module_or_path: fs.readFileSync(path.join(pkg, 'cascade_web_bg.wasm'))}); }
    catch (e) { coreError = e; throw e; }
  };
  await page(THREE, init, core.Demo, core.DayWorld, core.ServiceHall);
} else {
  await page(THREE, async () => { throw new Error('no core in node'); }, class {}, class {}, class {});
}
const buildMs = performance.now() - t0;
const G = globalThis.__greybox;
if (process.env.CASCADE_PKG && (coreError || !G.demo || !G.day)) {
  fs.unlinkSync(tmp);
  console.error('The core of the world did not load into the page: ' + (coreError ? coreError.message || coreError : 'no Demo'));
  process.exit(1);
}
G.enter();

// ---------- count the scene ----------
let meshes = 0, lineObjs = 0, inst = 0, geos = new Set(), mats = new Set();
// eslint-disable-next-line
const sceneRoot = (() => { let s = null; frameCb && 0; return s; })();
// find the scene through the camera parent chain is not possible; use a draw to fill stats
let now = 1000;
const runFrames = (n) => { const t = performance.now(); for (let i = 0; i < n; i++) { now += 1000 / 60; frameCb(now); } return (performance.now() - t) / n; };
runFrames(5);

if (process.env.ROUTE) {
  fs.unlinkSync(tmp);
  if (!process.env.CASCADE_PKG) { console.error('ROUTE=1 needs CASCADE_PKG: the route uses the real core'); process.exit(1); }
  const {selfTest, walkDay} = await import('./route.mjs');
  selfTest();
  const report = walkDay(G, {measure: () => ({...stats, cpuMsPerFrame: +runFrames(30).toFixed(2)}), mechanic: !!process.env.MECHANIC});
  console.log(JSON.stringify(report, null, 1));
  process.exit(0);
}

const VIEWS = {
  'хаб, старт': () => {},
  'хаб, окно открыто': () => { G.face(G.HOME.x + 43, G.HOME.y + 1.6, G.HOME.z - 60); },
  'узел башни': () => { G.P.pos.set(G.HOME.x + 47, G.HOME.y + G.HUB, G.HOME.z - 25); G.face(G.HOME.x + 47, G.HOME.y + G.HUB + 1.6, G.HOME.z - 60); },
  'ремонтный этаж': () => { G.P.pos.set(40, -60, -29); G.face(0, -58.4, -29); },
  'бокс Б-12': () => { G.P.pos.set(20, -60, -25); G.face(19.6, -58, -19.9); },
  'ангар': () => { G.P.pos.set(20, -90, -20); G.face(20, -88, 40); }
};
const out = {buildMs: Math.round(buildMs), drawSize: globalThis.__drawSize, counts: G.counts, views: {}};
for (const [name, set] of Object.entries(VIEWS)) {
  set();
  const ms = runFrames(120);
  out.views[name] = {...stats, cpuMsPerFrame: +ms.toFixed(2)};
}
console.log(JSON.stringify(out, null, 1));
fs.unlinkSync(tmp);
if (process.env.CHECK) {
  const G2 = globalThis.__greybox;
  G2.P.pos.set(G2.HOME.x + 43.6, G2.HOME.y, G2.HOME.z - 4.6); G2.P.vel.set(0,0,0); G2.P.yaw = 2.9; G2.P.pitch = 0;
  G2.keys.add('KeyW'); G2.simulate(3); G2.keys.delete('KeyW'); G2.keys.add('KeyA'); G2.simulate(2); G2.keys.clear(); G2.simulate(1);
  console.log('walk', G2.P.pos.toArray().map(x => x.toFixed(3)).join(' '));
  // aim at the city from the tower hub, looking north at many points
  const names = new Set();
  for (let a = -0.6; a <= 0.6; a += 0.05) {
    G2.P.pos.set(0, 900, 1000); G2.P.vel.set(0, 0, 0);
    G2.face(Math.sin(a) * 4000, -200, 1000 + Math.cos(a) * 4000);
    for (let i = 0; i < 6; i++) { now += 16; frameCb(now); }
    const h = G2.hover; if (h && h.data) names.add(h.type + ':' + h.data.name + ':' + (h.data.code || ''));
  }
  console.log('aim', [...names].sort().join(' | '));
}
if (process.env.EXT) {
  const v = new REAL.Vector3(), m = new REAL.Matrix4();
  globalThis.__scene.traverse(o => { if (!o.isInstancedMesh || o.count < 60) return;
    let mn=[1e9,1e9], mx=[-1e9,-1e9], far=0; const d=[];
    for (let i=0;i<o.count;i++){ o.getMatrixAt(i,m); v.setFromMatrixPosition(m); mn=[Math.min(mn[0],v.x),Math.min(mn[1],v.z)]; mx=[Math.max(mx[0],v.x),Math.max(mx[1],v.z)]; d.push(Math.hypot(v.x,v.z+1000)); }
    d.sort((a,b)=>a-b); const q=k=>Math.round(d[Math.floor(k*(d.length-1))]);
    console.log(o.count, Object.keys(o.userData).join(','), o.material.fog, 'x',Math.round(mn[0]),Math.round(mx[0]),'z',Math.round(mn[1]),Math.round(mx[1]),'dist p50',q(.5),'p90',q(.9),'max',q(1));
  });
}
if (process.env.LIST) {
  const rows = [];
  globalThis.__scene.traverse(o => { if (o.isInstancedMesh) { const g=o.geometry; const t=(g.index?g.index.count:g.attributes.position.count)/3; rows.push([o.count, t, o.count*t, o.castShadow, o.material.type, o.userData && Object.keys(o.userData).join(',')]); } });
  rows.sort((a,b)=>b[2]-a[2]); for (const r of rows) console.log(r.join('\t'));
  let m=0,l=0,sp=0; globalThis.__scene.traverse(o=>{ if(o.isInstancedMesh) return; if(o.isMesh) m++; else if(o.isLine) l++; else if(o.isSprite) sp++; });
  console.log('meshes',m,'lines',l,'sprites',sp);
}
if (process.env.PIXELS) {
  // Does hiding what is outside the room change the picture? Cast a grid of rays from the
  // camera through the image and find what each ray meets first among everything that could
  // be drawn (glass and other see-through things let the ray pass). A ray whose first thing
  // is one hidden by the room means a changed pixel.
  const G2 = globalThis.__greybox, sc = globalThis.__scene, rc = new REAL.Raycaster();
  const cam = (() => { let c = null; sc.traverse(o => { if (o.isCamera && !c) c = o; }); return c; })();
  const W = 48, H = 27, ZL = 6, FL = 7;
  function check(name) {
    for (let i = 0; i < 3; i++) { now += 1000 / 60; frameCb(now); }
    const camera = globalThis.__camera;
    const list = [];
    sc.traverseVisible(o => {
      if (!(o.isMesh || o.isSprite)) return;
      if (o.layers.isEnabled(FL)) return;  // too small to draw in either version
      const m = o.material; if (!m || m.transparent || m.opacity < 1 || m.visible === false) return;
      list.push(o);
    });
    const hiddenNow = list.filter(o => o.layers.isEnabled(ZL)).length;
    let changed = 0, hits = 0; globalThis.hist = {}; var hist = globalThis.hist;
    rc.camera = camera; rc.far = 3e5;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      rc.setFromCamera(new REAL.Vector2((x + 0.5) / W * 2 - 1, (y + 0.5) / H * 2 - 1), camera);
      rc.layers.enableAll();
      const h = rc.intersectObjects(list, false)[0];
      if (!h) continue;
      hits++;
      if (h.object.layers.isEnabled(ZL)) changed++;
      if (process.env.CONTROL) { const k = (h.object.isInstancedMesh ? 'inst' : h.object.type) + ' L' + Math.log2(h.object.layers.mask) + ' ' + (h.object.material.name || h.object.material.type) + ' d' + (h.distance < 10 ? '<10' : h.distance < 100 ? '<100' : h.distance < 1000 ? '<1k' : '>1k'); hist[k] = (hist[k] || 0) + 1; }
    }
    console.log(name.padEnd(34), 'room', String(G2.zoneNow() ? G2.zoneNow().name : '-').padEnd(7), 'hidden', String(hiddenNow).padStart(5), 'rays', hits, 'changed', changed);
    return changed;
  }
  const H0 = G2.HOME, RF = -60;
  const at = (x, y, z) => { G2.P.pos.set(x, y, z); G2.P.vel.set(0, 0, 0); };
  let bad = 0;
  const around = (label, x, y, z) => { for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; at(x, y, z); G2.face(x + Math.sin(a) * 10, y + 1.6, z - Math.cos(a) * 10); bad += check(`${label}, ${k * 45}°`); }
    at(x, y, z); G2.face(x + 0.01, y + 12, z); bad += check(`${label}, up`); at(x, y, z); G2.face(x + 0.01, y - 10, z + 0.5); bad += check(`${label}, down`); };
  if (process.env.CONTROL) {
    // the check itself: open the shutters but pretend the window is shut; the city must show as changed
    G2.S.shutters = true; G2.S.shutT = 1; G2.zones[0].portals[0].open = () => false;
    at(H0.x + 43.6, H0.y, H0.z - 4.6); G2.face(H0.x + 43.6, H0.y + 1.6, H0.z + 10);
    console.log('control, window open but treated as shut: changed', check('control')); console.log(globalThis.hist);
    process.exit(0);
  }
  G2.S.shutters = false; G2.S.shutT = 0;
  around('hab, shutters shut', H0.x + 43.6, H0.y, H0.z - 4.6);
  around('hab door', H0.x + 41.9, H0.y, H0.z - 8);
  around('corridor', H0.x + 42.5, H0.y, H0.z - 20);
  around('corridor bend', H0.x + 46, H0.y, H0.z - 29.3);
  around('repair floor east', 40, RF, -29);
  around('repair floor west', -20, RF, -29);
  around('booth Б-12', 20, RF, -25);
  around('booth Б-12 back', 20, RF, -15);
  around('booth Б-14', 42, RF, -40);
  G2.S.shutters = true; G2.S.shutT = 0.02;
  at(H0.x + 43.6, H0.y, H0.z - 4.6); G2.face(H0.x + 43.6, H0.y + 1.6, H0.z + 10); bad += check('hab, shutters start to open');
  console.log('changed rays in all views:', bad);
}
