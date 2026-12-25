// The moon's ground vehicles as the player sees them: «Сурок» (rover), «Вол»
// (truck, also a water tanker), «Рысь» (armoured car with a turret), «Шакал»
// (the raiders' buggy with a gun).
//
// How they are made: apps/mvp/vehicles/make.mjs puts each one together in code
// from shapes with cut edges, measures the light that reaches every corner and
// writes vehicles.bin + vehicles.json (`node apps/mvp/vehicles/make.mjs`).
// Here the shapes become skinned meshes with stiff bones, one bone for each
// moving part, so a whole vehicle with its wheels, arms, springs, doors, levers
// and turret is 5 to 7 draws, and all vehicles of a kind share their shapes. A
// livery is only another set of colours (cars/surfaces.mjs), damage and lamps
// are uniforms (cars/look.mjs), the driver's screens are cars/dash.mjs.
//
// What a frame pays for one: up to 30 m the full shape, without the driver's
// 4 000 triangles where nobody sits (he is no draw of his own) and without
// parts smaller than a pixel and a half, nor small ones in its shadow; from 30 m
// to 250 m the simple shape of 2 000 triangles; then a few boxes, from 1 700 m
// on only the lamps that shine. Bones are turned only when a part
// moved and the vehicle was in the last picture.
//
// How to check them: `node apps/mvp/tools/cars-shots.mjs OUT_DIR` (pictures of
// dev/cars-bench.html: from outside, from every seat, in the sun and at the
// night side, whole and broken; it prints the draws and the triangles).
//
// Axes: −z forward, x right, y up, y = 0 the ground under the unloaded wheels.
// All points this module gives (colliders, parts, anchors, crateSlots, seats)
// are [x, y, z] in the vehicle's own metres.
import * as THREE from 'three';
import {fileBytes} from '../files.mjs';
import binUrl from '../../vehicles/vehicles.bin';
import head from '../../vehicles/vehicles.json';
import {palette, ownUniforms, bodyMaterial, glassMaterial, decalMaterial, halos} from './cars/look.mjs';
import {LAMPS, LIVERIES} from './cars/surfaces.mjs';
import {PLATES, plateShift} from './cars/signs.mjs';
import {drawScreen, drawIdle, dashKey, PPM} from './cars/dash.mjs';
import {bendAt} from './cars/limb.mjs';

export {LIVERIES};
const NAMES_RU = {rover: 'СУРОК', truck: 'ВОЛ', tanker: 'ВОЛ', apc: 'РЫСЬ', buggy: 'ШАКАЛ'};
const D2R = Math.PI / 180;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, Number.isFinite(v) ? v : a));
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const lampId = (n) => LAMPS.indexOf(n);
const now = () => performance.now() / 1000;

// ---- shapes, once for each kind

let file = null;
/** Fetch the machines, before the first of them is built. */
export async function loadVehicles() { file = await fileBytes(binUrl); }
const view = ([at, bytes], T) => new T(file.buffer, file.byteOffset + at, bytes / T.BYTES_PER_ELEMENT);
const BALL = new THREE.Sphere(new THREE.Vector3(0, 1.4, 0), 6.2);
const shapes = new Map();
/** The outside of a body without its driver, as triangles in the vehicle's metres: {pos, idx, from, to}. */
export function topsOf(kind) { const g = shape(kind, 'ext'), X = head.kinds[kind].models.ext; return {pos: g.getAttribute('position').array, idx: g.index.array, from: X.crew * 3, to: X.tris * 3}; }

/**
 * The shape of a layer. 'ext' holds the simple model for further away too, so
 * each pass draws the stretch of triangles it needs: the driver's first, then
 * the parts from large to small (vehicles/order.mjs), then the simple model.
 * Between the draws it is set to the body alone, without a driver.
 */
function shape(kind, layer) {
  const key = kind + '/' + layer;
  if (shapes.has(key)) return shapes.get(key);
  const M = head.kinds[kind].models, m = M[layer], more = layer === 'ext' ? M.mid : null;
  if (!m) return null;
  const g = new THREE.BufferGeometry(), n = m.n + (more?.n ?? 0);
  const pos = new Float32Array(n * 3), nor = new Int8Array(n * 4), tag = new Uint8Array(n * 4), bone = new Uint8Array(n * 4), one = new Uint8Array(n * 4);
  const idx = new (n > 65535 ? Uint32Array : Uint16Array)((m.tris + (more?.tris ?? 0)) * 3);
  let at = 0, from = 0;
  for (const q of more ? [m, more] : [m]) {
    const p16 = view(q.pos, Int16Array), n8 = view(q.nor, Int8Array), I = view(q.idx, q.idx[1] === q.tris * 6 ? Uint16Array : Uint32Array);
    for (let i = 0; i < q.n * 3; i++) pos[at * 3 + i] = p16[i] / head.scale;
    for (let i = 0, o = at * 4; i < q.n; i++, o += 4) { nor[o] = n8[i * 3]; nor[o + 1] = n8[i * 3 + 1]; nor[o + 2] = n8[i * 3 + 2]; one[o] = 255; }
    tag.set(view(q.tag, Uint8Array), at * 4);
    for (let i = 0; i < I.length; i++) idx[from + i] = I[i] + at;
    at += q.n; from += I.length;
  }
  for (let i = 0; i < n * 4; i += 4) bone[i] = tag[i + 2];
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true));
  g.setAttribute('aTag', new THREE.BufferAttribute(tag, 4));
  g.setAttribute('skinIndex', new THREE.BufferAttribute(bone, 4));
  g.setAttribute('skinWeight', new THREE.BufferAttribute(one, 4, true));
  if (m.uv) g.setAttribute('aUv', new THREE.BufferAttribute(view(m.uv, Uint16Array), 2, true));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  if (m.crew) g.setDrawRange(m.crew * 3, (m.tris - m.crew) * 3);
  g.boundingSphere = BALL.clone();
  g.boundingBox = new THREE.Box3(new THREE.Vector3(-3, -0.5, -5), new THREE.Vector3(3, 4, 5));
  shapes.set(key, g);
  return g;
}

/** The end of the parts not smaller than `size`, m, in an ordered shape: a place in its index. */
function upTo(m, size) {
  let t = m.tris - m.crew;
  for (const [s, k] of m.sizes) if (s <= size) { t = k; break; }
  return (m.crew + t) * 3;
}

/** Where each part stands at rest and which way back from there (the bones' inverses). */
const rests = new Map();
function rest(kind) {
  if (rests.has(kind)) return rests.get(kind);
  const list = head.kinds[kind].nodes;
  const byName = new Map(list.map((n, i) => [n.name, i]));
  const abs = list.map((n) => new THREE.Matrix4().compose(new THREE.Vector3(...n.pos), new THREE.Quaternion(...(n.q ?? [0, 0, 0, 1])), new THREE.Vector3(1, 1, 1)));
  const R = {list, byName, inverse: abs.map((m) => m.clone().invert())};
  rests.set(kind, R);
  return R;
}

// ---- the driver's screens: one picture for all of a vehicle's

const frames = new Map();
/** Where each screen lies in the picture and the quads that show it. */
function screensOf(kind) {
  if (frames.has(kind)) return frames.get(kind);
  const list = head.kinds[kind].screens;
  let W = 0, y = 0;
  const rects = list.map((s) => { const r = {id: s.id, x: 0, y, w: Math.round(s.w * PPM), h: Math.round(s.h * PPM), s}; y += r.h + 8; W = Math.max(W, r.w); return r; });
  const H = Math.max(1, y - 8); W = Math.max(1, W);
  const quads = (which) => {
    const pos = [], uv = [], idx = [], nor = [], node = [];
    for (const r of rects.filter(which)) {
      const {c, x, y: u, w, h, node: n} = r.s, o = pos.length / 3;
      const N = [x[1] * u[2] - x[2] * u[1], x[2] * u[0] - x[0] * u[2], x[0] * u[1] - x[1] * u[0]];
      for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        pos.push(c[0] + x[0] * a * w / 2 + u[0] * b * h / 2, c[1] + x[1] * a * w / 2 + u[1] * b * h / 2, c[2] + x[2] * a * w / 2 + u[2] * b * h / 2);
        uv.push((r.x + (a + 1) / 2 * r.w) / W, 1 - (r.y + (1 - (b + 1) / 2) * r.h) / H); nor.push(...N);
        node.push(rest(kind).byName.get(n) ?? 0, 0, 0, 0);
      }
      idx.push(o, o + 1, o + 2, o, o + 2, o + 3);
    }
    if (!pos.length) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint8Array(node), 4));
    g.setAttribute('skinWeight', new THREE.BufferAttribute(new Uint8Array(node.length).map((_, i) => (i % 4 ? 0 : 255)), 4, true));
    g.setIndex(idx);
    g.boundingSphere = BALL.clone();
    return g;
  };
  const F = {rects, W, H, solid: quads((r) => r.id !== 'sight'), clear: quads((r) => r.id === 'sight'), idle: null};
  frames.set(kind, F);
  return F;
}
function picture(F) {
  const cv = document.createElement('canvas'); cv.width = F.W; cv.height = F.H;
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  return {ctx: cv.getContext('2d', {willReadFrequently: true}), tex};
}
function idlePicture(kind) {
  const F = screensOf(kind);
  if (!F.idle) { F.idle = picture(F); for (const r of F.rects) if (r.id !== 'sight') drawIdle(F.idle.ctx, r, NAMES_RU[kind], kind); }
  return F.idle;
}

// ---- the shade under a vehicle, as the maker of the shapes measured it

const shades = new Map();
function shadeOf(kind) {
  if (shades.has(kind)) return shades.get(kind);
  const D = head.kinds[kind].ground, src = view(D.at, Uint8Array), px = new Uint8Array(src.length * 4);
  for (let i = 0; i < src.length; i++) px[i * 4 + 3] = src[i] * 0.86;
  const tex = new THREE.DataTexture(px, D.nx, D.nz);
  tex.magFilter = tex.minFilter = THREE.LinearFilter; tex.needsUpdate = true;
  const S = {x: D.x, z: D.z, tex, geo: new THREE.PlaneGeometry(D.w, D.d).rotateX(-Math.PI / 2)};
  shades.set(kind, S);
  return S;
}

let flashTex = null;
function flashPicture() {
  if (flashTex) return flashTex;
  const cv = document.createElement('canvas'); cv.width = cv.height = 128;
  const c = cv.getContext('2d', {willReadFrequently: true});
  c.translate(64, 64);
  const g = c.createRadialGradient(0, 0, 0, 0, 0, 62);
  g.addColorStop(0, 'rgba(255,250,235,1)'); g.addColorStop(0.18, 'rgba(255,214,140,.95)'); g.addColorStop(0.5, 'rgba(255,140,50,.35)'); g.addColorStop(1, 'rgba(255,90,20,0)');
  c.fillStyle = g;
  for (let i = 0; i < 6; i++) { c.save(); c.rotate(i * Math.PI / 3 + 0.2); c.beginPath(); c.moveTo(0, -11); c.quadraticCurveTo(30, -5, 62, 0); c.quadraticCurveTo(30, 5, 0, 11); c.fill(); c.restore(); }
  c.beginPath(); c.arc(0, 0, 26, 0, 7); c.fill();
  flashTex = new THREE.CanvasTexture(cv); flashTex.colorSpace = THREE.SRGBColorSpace;
  return flashTex;
}

/**
 * A moving part of a vehicle as a thing of its own (a wheel that lies at the
 * roadside): the shapes of the named bones round the first one's centre.
 */
export function loosePart(kind, livery, names) {
  const R = rest(kind), g0 = shape(kind, 'ext'), tag = g0.getAttribute('aTag').array, idx = g0.index.array, bones = new Set(names.map((n) => R.byName.get(n))), keep = [], {start, count} = g0.drawRange;
  for (let i = start; i < start + count; i += 3) if (bones.has(tag[idx[i] * 4 + 2])) keep.push(idx[i], idx[i + 1], idx[i + 2]);
  const g = new THREE.BufferGeometry(), c = R.list[R.byName.get(names[0])].pos;
  for (const a of ['position', 'normal', 'aTag']) g.setAttribute(a, g0.getAttribute(a));
  g.setIndex(keep); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(...c), 1.6);
  const m = new THREE.Mesh(g, bodyMaterial(palette(kind, livery), ownUniforms(head.kinds[kind].dents))), o = new THREE.Group();
  m.position.set(-c[0], -c[1], -c[2]); m.castShadow = m.receiveShadow = true; o.add(m);
  return o;
}

// Whole vehicles far away have one material for each livery: thirty of them follow each other without a change of paint.
const plain = new Map();
function plainOf(kind, livery, pal) {
  const key = kind + '/' + livery;
  if (!plain.has(key)) plain.set(key, bodyMaterial(pal, ownUniforms([])));
  return plain.get(key);
}

const V = new THREE.Vector3(), A = new THREE.Vector3(), B = new THREE.Vector3(), Yv = new THREE.Vector3(), Zv = new THREE.Vector3(), M4 = new THREE.Matrix4(), Q = new THREE.Quaternion();
let count = 0;

/**
 * One vehicle. kind: rover | truck | apc | buggy; livery: see LIVERIES (a truck
 * in 'water' is the tanker). The API is fixed with the integrator; beyond it:
 * `seats` (the eyes and the best look down, radians), `fill(k)` (the tanker's
 * level), `setPlate(i)`, `engine(on)` (the cabin's light and the marker lamps),
 * `screens` ([{id, w, h, s: {c, x, y, w, h}}], the pictures' own pixels and where each hangs, cabin.mjs),
 * `grips` ({driver, gunner}: [left, right] handles for his hands, cars/arms.mjs),
 * `crew(who)` (0 nobody, 1 a driver sits at the yoke, 2 the player does: only
 * what he sees of himself is drawn, his chest and legs).
 */
export function buildVehicle(kind, livery = LIVERIES[kind]?.[0]) {
  const K = kind === 'truck' && livery === 'water' ? 'tanker' : kind;
  const D = head.kinds[K];
  if (!D) throw new Error(`no vehicle ${kind}`);
  const R = rest(K);
  const serial = count++;

  // ---- looks
  const pal = palette(kind, livery), own = ownUniforms(D.dents);
  const plate = new THREE.Vector2(...plateShift(serial % PLATES.length));
  const body = bodyMaterial(pal, own), glass = glassMaterial(own), decal = decalMaterial(pal, own, plate);
  const lamp = own.uLamp.value;

  // ---- parts that move, as bones
  const group = new THREE.Group(); group.name = `car-${kind}`;
  const rig = new THREE.Object3D(), bones = new THREE.Object3D();
  group.add(rig); rig.add(bones);
  const nodes = R.list.map((n) => {
    const o = new THREE.Object3D(); o.name = n.name;
    const up = n.parent ? R.list[R.byName.get(n.parent)].pos : [0, 0, 0];
    o.position.set(n.pos[0] - up[0], n.pos[1] - up[1], n.pos[2] - up[2]);
    if (n.q) o.quaternion.set(...n.q);
    return o;
  });
  R.list.forEach((n, i) => (n.parent ? nodes[R.byName.get(n.parent)] : bones).add(nodes[i]));
  const node = (name) => nodes[R.byName.get(name)] ?? null;
  const skeleton = new THREE.Skeleton(nodes, R.inverse);

  // All that is drawn stands at the vehicle's zero. The bones are turned only
  // when something moved (below): `back` is the way back from where the
  // vehicle stood then, so parts that stand still cost nothing.
  const flat = [], back = new THREE.Matrix4();
  let seen = true, moved = true;
  const mark = () => { seen = true; };
  const mesh = (geo, mat, name, order = 0) => {
    if (!geo) return null;
    const m = new THREE.SkinnedMesh(geo, mat);
    m.name = `car-${name}`; m.renderOrder = order;
    m.bind(skeleton, new THREE.Matrix4());
    m.bindMode = THREE.DetachedBindMode; m.bindMatrixInverse = back;
    m.boundingSphere = BALL;
    m.onBeforeRender = m.onBeforeShadow = mark;
    rig.add(m); flat.push(m);
    return m;
  };
  skeleton.update = () => {}; // three.js would do it in each frame; bend() below does
  const near = {ext: mesh(shape(K, 'ext'), body, 'ext'), int: mesh(shape(K, 'int'), body, 'int'), decal: mesh(shape(K, 'decal'), decal, 'decal', 1), glass: mesh(shape(K, 'glass'), glass, 'glass', 6)};
  if (near.int) near.int.userData.noCast = true;
  const far = new THREE.Mesh(shape(K, 'far'), plainOf(kind, livery, pal)); far.name = 'car-far'; rig.add(far); flat.push(far);
  /** Which stretch of a shape a pass draws, and how it is left after it. */
  const stretch = (m, look, shadow) => {
    const range = m.geometry.drawRange, {start, count} = range, r = {from: 0, to: 0};
    const on = (f) => () => { seen = true; f(r); range.start = r.from; range.count = r.to - r.from; };
    m.onBeforeRender = on(look); m.onBeforeShadow = on(shadow ?? look);
    m.onAfterRender = m.onAfterShadow = () => { range.start = start; range.count = count; };
  };
  const X = D.models.ext, I0 = D.models.int, simple = (r) => { r.from = X.tris * 3; r.to = r.from + D.models.mid.tris * 3; };
  let away = 0;
  // What is smaller than a pixel and a half is left out, and more of it for the sun's shadow. (The simple
  // shape is no caster for the full one: it stands proud of it here and there, a tenth of the body would be dark.)
  stretch(near.ext, (r) => { if (level > 0) return simple(r); r.from = who ? 0 : X.crew * 3; r.to = upTo(X, close ? 0 : away * 0.0021); },
    (r) => { if (level > 0) return simple(r); r.from = who === 1 ? 0 : X.crew * 3; r.to = upTo(X, close ? 0.05 : 0.2); });
  stretch(near.int, (r) => { r.from = who ? 0 : I0.crew * 3; r.to = I0.tris * 3; });
  // Screens.
  const F = screensOf(K);
  const scr = new THREE.MeshBasicMaterial({map: idlePicture(K).tex, toneMapped: false});
  const screens = mesh(F.solid, scr, 'screens', 1);
  const sightMat = F.clear ? new THREE.MeshBasicMaterial({map: idlePicture(K).tex, toneMapped: false, transparent: true, depthWrite: false, side: THREE.DoubleSide}) : null;
  const sight = mesh(F.clear, sightMat, 'sight', 8);
  // Lamps' halos, sparks among them.
  const glow = halos([...(D.halos ?? []), ...(D.sparks ?? []).map((p) => ({p, d: [0, 1, 0], lamp: 'spark', size: 0.34, all: true}))], own);
  rig.add(glow); flat.push(glow);
  const shining = [...new Set((D.halos ?? []).map((h) => lampId(h.lamp)))].map((i) => lamp[i]);
  // The shade on the ground: lies on the plane its wheels stand on.
  const G = shadeOf(K);
  const shade = new THREE.Mesh(G.geo, new THREE.MeshBasicMaterial({map: G.tex, transparent: true, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2}));
  shade.name = 'car-shade'; shade.renderOrder = 0.5; shade.userData.noCast = true;
  rig.add(shade);

  // ---- light sources for the pool
  const spot = new THREE.SpotLight(0xf2f6ff, 0, 70, 0.5, 0.6, 2);
  const S = D.spot ?? {pos: [0, 0.8, -2], target: [0, -0.5, -14]};
  spot.position.set(...S.pos); spot.target.position.set(...S.target);
  rig.add(spot, spot.target);
  const workL = new THREE.PointLight(0xfff4e2, 0, 14, 2);
  workL.position.set(...(D.work ?? [0, 2.4, 0]));
  rig.add(workL);

  // ---- wheels
  const n = R.list.filter((x) => x.name.startsWith('pivot_')).length;
  const wheels = Array.from({length: n}, (_, i) => ({pivot: node(`pivot_${i}`), spin: node(`spin_${i}`), steer: i < 2}));
  const squash = wheels.map((_, i) => node(`squash_${i}`));
  const restY = wheels.map((w) => w.pivot.position.y);
  const links = (D.links ?? []).map((l) => ({...l, o: node(l.node), L: Math.hypot(l.b[0] - l.a[0], l.b[1] - l.a[1], l.b[2] - l.a[2]), up: new THREE.Vector3(...l.ref)}));
  const steerMax = (D.steer ?? 34) * D2R, upMost = D.up ?? 0.18;
  const footX = wheels.map((w) => w.pivot.position.x), footZ = wheels.map((w) => w.pivot.position.z), midZ = footZ.reduce((a, b) => a + b, 0) / n;
  const sumX = footX.reduce((a, b) => a + b * b, 0), sumZ = footZ.reduce((a, b) => a + (b - midZ) ** 2, 0);
  let dim = 1, ground = 1;
  /** The shade follows the wheels; it is gone when they hang in the air, and thins out far away. */
  function lay() {
    let a = 0, b = 0, c = 0, down = 0;
    for (let i = 0; i < n; i++) { const y = wheels[i].pivot.position.y - restY[i]; a += y / n; b += footX[i] * y / sumX; c += (footZ[i] - midZ) * y / sumZ; down += clamp((y + 0.135) / 0.05) / n; }
    shade.position.set(G.x, a + b * G.x + c * (G.z - midZ) + 0.045, G.z); // over the marks of a bay (0.038)
    shade.rotation.set(-Math.atan(c), 0, Math.atan(b));
    ground = down; shade.material.opacity = dim * down;
  }

  // ---- levers, pedals, the yoke: value → turn
  const turns = {};
  for (const [name, t] of Object.entries(D.turns ?? {})) turns[name] = {o: node(t.node), axis: new THREE.Vector3(...t.axis).normalize(), k: t.deg * D2R, v: 0};
  const turn = (name, v) => { const t = turns[name]; if (!t || t.v === v) return; t.v = v; moved = true; t.o.quaternion.setFromAxisAngle(t.axis, v * t.k); };

  // ---- handles for the hands: the middle of the fist, x along the handle, z back to the wrist
  const grips = {};
  for (const [seat, pair] of Object.entries(D.grips ?? {})) grips[seat] = pair.map((g, i) => {
    const o = new THREE.Object3D(), at = R.list[R.byName.get(g.node)].pos;
    o.position.set(g.p[0] - at[0], g.p[1] - at[1], g.p[2] - at[2]);
    A.set(...g.a).normalize(); Zv.set(...g.b); Zv.addScaledVector(A, -A.dot(Zv)).normalize();
    V.copy(A).multiplyScalar(i ? -1 : 1); Yv.crossVectors(Zv, V);
    o.quaternion.setFromRotationMatrix(M4.makeBasis(V, Yv, Zv));
    node(g.node).add(o);
    return {o, r: g.r};
  });
  const steerYoke = () => turn('yoke', Math.round(-wheels[0].pivot.rotation.y / steerMax * 200) / 200);

  // ---- the one who drives: his fists are on the yoke, the arms follow them, his head looks into the turn
  const C = D.crew, man = node('crew'), lap = node('legs'), headO = node('crew_head');
  const P3 = [0, 0, 0], E3 = [0, 0, 0], arms = C.arms.map((a) => ({
    ...a, up: node(a.up), fore: node(a.fore), fist: node(a.fist), at: R.list[R.byName.get('crew')].pos,
    w: new THREE.Vector3(...a.g).sub(V.set(...C.hub)), u0: new THREE.Vector3(...a.e).sub(V.set(...a.s)).normalize(), f0: new THREE.Vector3(...a.g).sub(V.set(...a.e)).normalize(),
  }));
  let who = 0, held = 9;
  function seated() {
    const m = who === 1 && !wreck ? 1 : 0.0001;
    man.scale.setScalar(m); lap.scale.setScalar(who && !wreck ? 1 : 0.0001);
    for (const a of arms) a.fist.scale.setScalar(m);
    own.uMine.value = who === 2 ? 1 : 0;
    held = 9; moved = true;
  }
  function drive() {
    const y = turns.yoke, t = now();
    headO.rotation.set(0.04 * Math.sin(t * 0.37 + serial), 0.13 * Math.sin(t * 0.23 + serial * 2.1) - 0.5 * y.v, 0);
    if (y.v === held) return;
    held = y.v;
    for (const a of arms) {
      V.copy(a.w).applyQuaternion(y.o.quaternion);
      P3[0] = V.x + C.hub[0]; P3[1] = V.y + C.hub[1]; P3[2] = V.z + C.hub[2];
      bendAt(a.s, P3, C.bones[0], C.bones[1], a.pole, E3);
      a.fore.position.set(E3[0] - a.at[0], E3[1] - a.at[1], E3[2] - a.at[2]);
      a.up.quaternion.setFromUnitVectors(a.u0, V.set(E3[0] - a.s[0], E3[1] - a.s[1], E3[2] - a.s[2]).normalize());
      a.fore.quaternion.setFromUnitVectors(a.f0, V.set(P3[0] - E3[0], P3[1] - E3[1], P3[2] - E3[2]).normalize());
    }
  }

  // ---- doors
  let wreck = false, hurt = 0, opened = false, loading = false;
  const doorK = {}, crew = /^door|^ramp/, load = /^side|^gate|^ramp/;
  const doors = Object.entries(D.doors ?? {}).map(([id, d]) => {
    const o = node(d.node), axis = d.axis ? new THREE.Vector3(...d.axis).normalize() : null, home = o.position.clone();
    const put = (k) => {
      moved = true;
      const e = smooth(0, 1, k);
      if (axis) o.quaternion.setFromAxisAngle(axis, e * d.deg * D2R);
      if (d.slide) o.position.set(home.x + d.slide[0] * e, home.y + d.slide[1] * e, home.z + d.slide[2] * e);
    };
    doorK[id] = 0;
    /** A beaten body holds its bonnet ajar, a wreck its left door. */
    const hold = () => put(Math.max(doorK[id], id === 'hood' ? ajar : wreck && id === 'door_l' ? 0.55 : 0));
    return {id, hold, set(k) {
      doorK[id] = clamp(k); hold();
      // An open door switches the light in the cabin on, a side board, the gate or the ramp the lamps over the load.
      let any = false, bed = false;
      for (const i in doorK) if (doorK[i] > 0.03) { any ||= crew.test(i); bed ||= load.test(i); }
      if (any !== opened || bed !== loading) { opened = any; loading = bed; lampsNow(); }
    }};
  });
  let ajar = 0;

  // ---- lamps
  const on = {head: false, brake: false, tail: false, beacon: false, work: false, engine: false, reverse: false};
  let steady = 1; // the left head lamp of a beaten vehicle goes out for moments
  const dead = {headL: false, headR: false, tailL: false};
  const set = (name, r, g, b) => lamp[lampId(name)].set(r, g, b);
  function lampsNow() {
    const w = wreck ? 0 : 1;
    const h = on.head ? w : 0;
    set('headL', ...(dead.headL ? [0, 0, 0] : [6.2 * h, 6.5 * h, 7 * h])); set('headR', ...(dead.headR ? [0, 0, 0] : [6.2 * h, 6.5 * h, 7 * h]));
    const t = w * (on.brake ? 4.6 : on.tail ? 0.85 : 0);
    set('tailR', t, t * 0.055, t * 0.03); if (dead.tailL) set('tailL', 0, 0, 0); else set('tailL', t, t * 0.055, t * 0.03);
    const m = w * (on.tail || on.engine ? 1.5 : 0);
    set('marker', m, m * 0.42, m * 0.06);
    const power = (partOk.battery ?? 100) > 0, work = on.work || (loading && power), k = w * (work ? 5 : 0);
    set('work', k, k, k * 0.96);
    const rv = w * (on.reverse ? 3 : 0); set('reverse', rv, rv, rv);
    const lit = opened && power, c = w * (on.engine ? 1 : awake || lit ? 0.6 : 0);
    set('cabin', c * 1.5, c * 1.38, c * 1.15); own.uCabin.value = wreck ? 0 : on.engine || awake || lit ? 0.05 : 0.012; own.uRoom.value.set(1.5, 1.34, 1.1).multiplyScalar(c * 1.4);
    spot.intensity = h * (dead.headL || dead.headR ? 700 : 1400); steady = 1;
    workL.intensity = w * (work ? 26 : 0);
    if (!on.beacon || wreck) set('beacon', 0, 0, 0);
    // No draw for halos of lamps that are all off.
    glow.visible = !wreck && (on.beacon || hurt >= 0.75 || shining.some((c) => c.x + c.y + c.z > 0.02));
  }
  const lampSwitch = (k) => (v) => { v = !!v; if (on[k] === v) return; on[k] = v; lampsNow(); };
  const lamps = {head: lampSwitch('head'), brake: lampSwitch('brake'), tail: lampSwitch('tail'), beacon: lampSwitch('beacon'), work: lampSwitch('work'), reverse: lampSwitch('reverse')};

  // ---- the turret
  let turret = null, shot = 0;
  const T = D.turret;
  let flash = null, flashLight = null, recoil = null;
  if (T) {
    const yaw = node(T.yaw), pitch = node(T.pitch), at = R.list[R.byName.get(T.pitch)].pos;
    recoil = T.recoil ? node(T.recoil) : null;
    const muzzle = new THREE.Object3D(); muzzle.name = 'muzzle';
    muzzle.position.set(T.muzzle[0] - at[0], T.muzzle[1] - at[1], T.muzzle[2] - at[2]);
    pitch.add(muzzle);
    const q = new THREE.PlaneGeometry(1, 1), mat = new THREE.MeshBasicMaterial({map: flashPicture(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, color: new THREE.Color(4, 3.4, 2.6)});
    flash = new THREE.Group(); flash.visible = false;
    for (const r of [[0, 0, 0], [0, Math.PI / 2, 0], [Math.PI / 2, 0, 0]]) { const f = new THREE.Mesh(q, mat); f.rotation.set(...r); f.renderOrder = 7; if (r[1] || r[0]) { f.position.z = -0.28; f.scale.set(1.3, 0.55, 1); if (r[0]) f.rotation.set(Math.PI / 2, 0, Math.PI / 2); } else f.scale.set(0.75, 0.75, 1); flash.add(f); }
    muzzle.add(flash);
    flashLight = new THREE.PointLight(0xffb060, 0, 18, 2); flashLight.userData.air = {unseen: true}; muzzle.add(flashLight);
    turret = {
      yaw, pitch, muzzle,
      flash() { shot = now(); flash.visible = true; flash.rotation.z = Math.random() * 6.28; const k = 0.8 + Math.random() * 0.5; flash.scale.setScalar(k * (T.flash ?? 1)); flashLight.intensity = 60; },
      heat(k) { k = clamp(k); const g = smooth(0.35, 1, k); set('heat', 3.2 * g * g, 0.75 * g * g * g, 0.12 * g * g * g); },
    };
  }

  // ---- what hangs under the roof: a pendulum in the moon's weak pull
  const cord = D.charm ? {o: node(D.charm.node), w2: D.charm.stand ? 90 : 1.62 / D.charm.l, k: D.charm.stand ? -0.32 : 1, x: 0, z: 0, vx: 0, vz: 0, speed: 0, head: 0, ax: 0, az: 0, t: 0} : null;
  function swing(s, t) {
    const c = cord, dt = t - c.t; c.t = t;
    const speed = s.speed ?? 0, head = (s.heading ?? 0) * D2R;
    if (!(dt > 0.001 && dt < 0.25)) { c.speed = speed; c.head = head; return; }
    // Where it wants to hang: the pull less the vehicle's own acceleration.
    const f = 1 - Math.exp(-dt * 7), turn = Math.atan2(Math.sin(head - c.head), Math.cos(head - c.head)) / dt;
    c.ax += (clamp((speed - c.speed) / dt, -7, 7) - c.ax) * f; c.az += (clamp(turn * speed, -5, 5) - c.az) * f;
    c.speed = speed; c.head = head;
    const X = c.k * (-Math.atan(c.ax / 1.62) - (s.pitch ?? 0)), Z = c.k * (-Math.atan(c.az / 1.62) - (s.roll ?? 0));
    for (let k = 0, h = dt / 4; k < 4; k++) {
      c.vx += (c.w2 * Math.sin(X - c.x) - 0.7 * c.vx) * h; c.vz += (c.w2 * Math.sin(Z - c.z) - 0.7 * c.vz) * h;
      c.x = clamp(c.x + c.vx * h, -1.15, 1.15); c.z = clamp(c.z + c.vz * h, -1.15, 1.15);
    }
    c.o.rotation.set(c.x, 0, c.z); moved = true;
  }

  // ---- the driver's screens
  let awake = false, live = null, key = '', drawn = 0;
  const swLamp = (name, v, c = [0.35, 1.3, 1.7]) => set(name, v ? c[0] : 0.012, v ? c[1] : 0.016, v ? c[2] : 0.018);
  const dash = {
    wake(v) {
      v = !!v;
      if (v === awake) return;
      awake = v;
      if (v) {
        live ??= picture(F); key = '';
        scr.map = live.tex; if (sightMat) sightMat.map = live.tex;
      } else { scr.map = idlePicture(K).tex; if (sightMat) sightMat.map = idlePicture(K).tex; for (const s of ['swLight', 'swEngine', 'swBrake', 'swWarn']) set(s, 0, 0, 0); set('reverse', 0, 0, 0); on.engine = false; }
      lampsNow(); show();
    },
    draw(s) {
      if (!awake || wreck) return;
      steerYoke(); // now, so that the hands go with it
      turn('throttle', clamp(Math.abs(s.throttle ?? 0))); turn('brake', clamp(s.brake ?? 0));
      turn('gear', s.reverse ? -1 : s.handbrake || !s.engine ? 0 : 1); turn('hand', s.handbrake ? 1 : 0);
      if (!!s.engine !== on.engine) { on.engine = !!s.engine; lampsNow(); }
      swLamp('swLight', s.lights); swLamp('swEngine', s.engine, [0.3, 1.5, 0.6]); swLamp('swBrake', s.handbrake, [1.8, 0.8, 0.1]);
      swLamp('swWarn', (s.warn ?? []).length && Math.floor((s.t ?? 0) * 2) % 2, [1.9, 0.75, 0.08]);
      const rv = s.reverse && s.engine ? 3 : 0; set('reverse', rv, rv, rv);
      const yaw = turret ? turret.yaw.rotation.y : 0, k = dashKey(s) + (turret ? Math.round(yaw * 20) : ''), t = now();
      if (cord) swing(s, t);
      if (k === key || t - drawn < 0.1) return;
      key = k; drawn = t;
      for (const r of F.rects) drawScreen(live.ctx, r.id, r, s, K, yaw);
      live.tex.needsUpdate = true;
    },
  };

  // ---- damage
  const partOk = {};
  const bends = (D.bent ?? []).map((b) => ({o: node(b.node), axis: new THREE.Vector3(...b.axis).normalize(), k: b.deg * D2R}));
  function damage(k, parts = {}) {
    k = clamp(k); hurt = k; wreck = k >= 1;
    far.material = k > 0.25 ? body : plainOf(kind, livery, pal);
    own.uDmg.value.set(clamp((k - 0.06) / 0.78), smooth(0.12, 0.8, k), wreck ? 1 : 0, 0);
    dead.headL = k >= 0.75; dead.tailL = k >= 0.85;
    ajar = k >= 0.4 ? 0.13 + 0.25 * smooth(0.4, 1, k) : 0;
    for (const d of doors) d.hold();
    if (near.glass) near.glass.userData.gone = wreck;
    for (const e of bends) e.o.quaternion.setFromAxisAngle(e.axis, k < 0.4 ? 0 : e.k * (0.7 + 0.5 * smooth(0.4, 1, k)));
    const b = node('body'), h = R.list[R.byName.get('body')].pos;
    b.position.y = h[1] - (wreck ? D.settle ?? 0.1 : 0); b.rotation.set(wreck ? 0.02 : 0, 0, wreck ? -0.035 : 0);
    const names = n === 6 ? ['fl', 'fr', 'ml', 'mr', 'rl', 'rr'] : ['fl', 'fr', 'rl', 'rr'];
    names.forEach((w, i) => {
      const v = parts['wheel_' + w] ?? 100, flat = wreck || v < 25; // as the core counts it
      const q = squash[i]; q.scale.y = flat ? 0.84 : 1; q.position.y = flat ? -restY[i] * 0.16 : 0;
      q.rotation.z = flat && !wreck ? (i % 2 ? -0.05 : 0.05) : 0;
    });
    // Torn cables hang from a wreck; a unit that is broken shows its own mechanism there (nodes.mjs).
    for (const id of ['battery', 'motor', 'computer', 'cooler']) { partOk[id] = parts[id] ?? 100; const o = node(`hang_${id}`); if (o) o.scale.setScalar(wreck ? 1 : 0.0001); }
    stateLamps(0);
    lampsNow(); seated(); show();
  }
  function stateLamps(t) {
    for (const id of ['battery', 'motor', 'computer', 'cooler']) {
      const v = partOk[id] ?? 100;
      if (wreck) set(id, 0, 0, 0);
      else if (v >= 60) set(id, 0.25, 1.5, 0.5);
      else if (v >= 25) set(id, 2.0, 0.9, 0.08);
      else { const b = v > 0 || Math.floor(t * 3) % 2 ? 1 : 0.08; set(id, 2.6 * b, 0.14 * b, 0.08 * b); }
    }
  }

  // ---- how much of it is drawn
  let level = 0, close = true;
  function show() {
    const L0 = level === 0, C = L0 && close;
    near.ext.visible = level < 2;
    if (near.int) near.int.visible = C;
    if (near.decal) near.decal.visible = L0;
    if (near.glass) near.glass.visible = L0 && !near.glass.userData.gone;
    if (screens) screens.visible = C && !wreck;
    if (sight) sight.visible = C && awake && !wreck;
    shade.visible = L0;
    far.visible = level === 2;
    moved = true;
  }
  function lod(d) {
    const l = d < (level === 0 ? 31 : 29.5) ? 0 : d < (level >= 2 ? 245 : 255) ? 1 : d < (level === 3 ? 1600 : 1700) ? 2 : 3, c = d < (close ? 15 : 14);
    // (Beyond 1700 m a truck is three pixels long: only its lamps are seen.)
    away = d; dim = clamp((29.5 - d) / 10); shade.material.opacity = dim * ground;
    if (l === level && c === close) return;
    level = l; close = c; show();
  }

  // ---- each frame, before the picture: arms, the yoke, what blinks
  function pose() {
    // A hard landing must not push a tyre through the floor.
    for (let i = 0; i < n; i++) if (wheels[i].pivot.position.y > restY[i] + upMost) wheels[i].pivot.position.y = restY[i] + upMost;
    for (const l of links) {
      const w = wheels[l.wheel], dy = Math.min(w.pivot.position.y - restY[l.wheel], upMost);
      if (l.dy === dy) continue;
      l.dy = dy;
      A.set(l.a[0], l.a[1] + dy * l.ka, l.a[2]); B.set(l.b[0], l.b[1] + dy * l.kb, l.b[2]);
      V.subVectors(B, A); const len = V.length() || 1e-6; V.multiplyScalar(1 / len);
      Yv.crossVectors(l.up, V).normalize(); Zv.crossVectors(V, Yv);
      l.o.position.copy(A); l.o.quaternion.setFromRotationMatrix(M4.makeBasis(V, Yv, Zv));
      l.o.scale.x = l.mode === 'stretch' ? len / l.L : 1;
    }
    if (level === 0) { lay(); if (who === 1 && !wreck) drive(); }
  }
  /** Did a wheel or the gun move since the last time? (Doors, levers and the rest say so themselves.) */
  const stood = new Float32Array(n * 3 + 2).fill(1e9);
  const other = (k, v) => { if (Math.abs(stood[k] - v) <= 1e-4) return false; stood[k] = v; return true; };
  function stirred() {
    let any = false;
    for (let i = 0; i < n; i++) { const w = wheels[i]; any = other(i * 3, w.pivot.position.y) || any; any = other(i * 3 + 1, w.pivot.rotation.y) || any; any = other(i * 3 + 2, w.spin.rotation.x) || any; }
    if (turret) { any = other(n * 3, turret.yaw.rotation.y) || any; any = other(n * 3 + 1, turret.pitch.rotation.x) || any; }
    return any;
  }
  function blink() {
    const t = now();
    if (on.beacon && !wreck) { const f = (t * 1.1 + serial * 0.37) % 1, k = f < 0.09 || (f > 0.17 && f < 0.26) ? 6.5 : 0.12; set('beacon', k, k * 0.42, k * 0.045); }
    if (hurt >= 0.5 && on.head && !dead.headL && !wreck) {
      const f = (t * 0.43 + serial * 0.41) % 1, k = f < 0.03 || (f > 0.055 && f < 0.075) || (f > 0.6 && f < 0.615) ? 0.1 : 1;
      if (k !== steady) { steady = k; set('headL', 6.2 * k, 6.5 * k, 7 * k); spot.intensity = 700 * (1 + k); }
    }
    if (hurt >= 0.75 && !wreck) { const f = (t * 0.7 + serial * 0.61) % 1, k = f < 0.22 && Math.sin(t * 91) > -0.1 ? 5 + 3 * Math.sin(t * 57) : 0; set('spark', k, k * 0.82, k * 0.5); } else if (lamp[lampId('spark')].x) set('spark', 0, 0, 0);
    if ((partOk.battery ?? 100) <= 0 || (partOk.motor ?? 100) <= 0 || (partOk.computer ?? 100) <= 0 || (partOk.cooler ?? 100) <= 0) stateLamps(t);
    if (turret && shot) {
      const a = t - shot;
      if (a > 0.05 && flash.visible) { flash.visible = false; flashLight.intensity = 0; }
      if (recoil) recoil.position.z = (T.back ?? 0.09) * (a < 0.03 ? a / 0.03 : Math.max(0, 1 - (a - 0.03) / 0.16)) + (recoil.userData.z ??= recoil.position.z);
      if (a > 0.3) shot = 0;
    }
    bones.visible = level < 2 || !!shot; // far away there is only the whole body to draw
  }
  // Every part follows the vehicle, but the bones are turned again only when one
  // of them moved and somebody saw the vehicle in the picture before: thirty
  // parked ones cost nothing. (Object3D.getWorldPosition of any part is right at any time.)
  const world = rig.matrixWorld;
  const bend = () => { bones.updateMatrixWorld(true); back.copy(world).invert(); THREE.Skeleton.prototype.update.call(skeleton); };
  rig.updateMatrixWorld = function () {
    blink();
    world.copy(group.matrixWorld);
    for (let i = 0; i < flat.length; i++) if (flat[i].visible) flat[i].matrixWorld.copy(world);
    if (level === 0) shade.updateMatrixWorld(true);
    if (level < 2 && seen) {
      steerYoke();
      const any = stirred();
      if (any || moved || shot || (who === 1 && close && !wreck)) { seen = moved = false; pose(); bend(); }
    } else if (shot) bend(); // the flash goes with the gun
  };

  const parts = {};
  for (const [id, p] of Object.entries(D.parts ?? {})) parts[id] = {center: p.center.slice(), normal: p.normal.slice(), node: node(p.node)};
  const seats = (D.seats ?? []).map((s) => ({...s}));

  damage(0, {}); set('level', 0, 0, 0); lampsNow(); show(); pose();

  return {
    group, wheels, turret, doors: doors.map(({id, set: f}) => ({id, set: f})), lamps, dash,
    colliders: (D.colliders ?? []).map((c) => ({min: c.min.slice(), max: c.max.slice(), kind: c.kind})),
    parts, damage, anchors: structuredClone(D.anchors ?? {}), crateSlots: (D.crateSlots ?? []).map((p) => p.slice()), lod,
    // beyond the agreed API
    kind, livery, seats, grips, screens: F.rects, body: {node: node('body'), at: R.list[R.byName.get('body')].pos},
    engine: lampSwitch('engine'),
    crew(v) { v = v === 1 || v === 2 ? v : 0; if (v !== who) { who = v; seated(); } },
    fill(k) { k = clamp(k); const v = 0.25 + 1.4 * k; set('level', 0.08 * v, 0.7 * v, 1.1 * v); const o = node('level'); if (o) { o.scale.y = Math.max(0.02, k); moved = true; } },
    setPlate(i) { plate.set(...plateShift(((i % PLATES.length) + PLATES.length) % PLATES.length)); },
    dispose() {
      group.removeFromParent();
      for (const m of [body, glass, decal, scr, sightMat, shade.material]) m?.dispose();
      glow.geometry.dispose(); glow.material.dispose(); skeleton.dispose(); live?.tex.dispose();
    },
  };
}
