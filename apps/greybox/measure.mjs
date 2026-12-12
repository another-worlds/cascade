// Measure the grey scene «Первый день» without a GPU: load the page script in Node
// with a stub DOM and a stub renderer that does what WebGLRenderer does on the CPU
// (matrix update, frustum culling, render list) and counts draw calls, shadow
// draw calls, triangles and instances. Then time the page's own frame loop.
//
// Usage (from apps/greybox, after npm ci):
//   node measure.mjs day1.html node_modules/three/build/three.module.js
// DPR=2 counts at a 1920 × 1080 image, as on a 4K screen. CHECK=1 adds a walk and an aim check, to compare two versions of the page.
// The numbers are what the page asks of the GPU, not frames per second: there is no GPU here.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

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
globalThis.location = {search: process.env.SEARCH || '', reload() {}};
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
  render(scene, camera) {
    globalThis.__scene = scene;
    scene.updateMatrixWorld();
    camera.updateMatrixWorld();
    m4.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    frustum.setFromProjectionMatrix(m4);
    let draws = 0, tris = 0, inst = 0, lines = 0, objects = 0;
    const casters = [];
    scene.traverseVisible(o => {
      if (!(o.isMesh || o.isLine || o.isSprite || o.isPoints)) return;
      objects++;
      if (!o.layers.test(camera.layers)) return;
      if (o.castShadow && o.isMesh) casters.push(o);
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
      for (const c of casters) if (visible(c, sf)) { sdraws++; tris += trisOf(c) * (c.isInstancedMesh ? c.count : 1); }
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
  .replace(/^import init, \{ Demo \} from .*$/m, '');
const tmp = path.join(path.dirname(new URL(import.meta.url).pathname), '.measure-page.mjs');
fs.writeFileSync(tmp, `export default async function(THREE, init, Demo) {\n${src}\n}\n`);
const page = (await import(pathToFileURL(tmp).href + '?' + Date.now())).default;
const t0 = performance.now();
await page(THREE, async () => { throw new Error('no core in node'); }, class {});
const buildMs = performance.now() - t0;
const G = globalThis.__greybox;
G.enter();

// ---------- count the scene ----------
let meshes = 0, lineObjs = 0, inst = 0, geos = new Set(), mats = new Set();
// eslint-disable-next-line
const sceneRoot = (() => { let s = null; frameCb && 0; return s; })();
// find the scene through the camera parent chain is not possible; use a draw to fill stats
let now = 1000;
const runFrames = (n) => { const t = performance.now(); for (let i = 0; i < n; i++) { now += 1000 / 60; frameCb(now); } return (performance.now() - t) / n; };
runFrames(5);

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
