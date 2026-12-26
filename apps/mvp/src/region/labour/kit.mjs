// What the machines of the work share: materials, a builder that merges
// shapes by material, small screens drawn on a canvas, motes (sparks and
// dust that fly in arcs: there is no air on the moon), the ores' looks, and
// the sounds of the drill, the scales, the crucible and the press.
import * as THREE from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {std, cached} from '../../places.mjs';
import {glowTexture} from '../../outpost.mjs';
import {createPanel} from '../../ui/panel.mjs';
import {SHOTS} from '../../audio/shots.mjs';
import {VOICES} from '../../audio/voices.mjs';
import {ramp} from '../../audio/engine.mjs';
import {thingMesh} from '../things.mjs';

// ---------------------------------------------------------------- materials

export const M = {
  shell: () => std('lb_shell', 0xdde2e6, 0.36, 0.14),
  graphite: () => std('lb_graphite', 0x2b3036, 0.46, 0.5),
  dark: () => std('lb_dark', 0x14171b, 0.62, 0.3),
  rubber: () => std('lb_rubber', 0x17191c, 0.94, 0),
  steel: () => std('lb_steel', 0xb4bcc4, 0.24, 0.94),
  brushed: () => std('lb_brushed', 0x868e97, 0.4, 0.86),
  orange: () => std('lb_orange', 0xe8752a, 0.42, 0.12),
  yellow: () => std('lb_yellow', 0xf2c230, 0.45, 0.1),
  brass: () => std('lb_brass', 0xc79a4e, 0.32, 0.9),
  lining: () => std('lb_lining', 0x8d7f70, 0.95, 0),
};

/** A lamp of its own: set(color, k) changes it. */
export function lamp(color = 0x4fd6ff, k = 1) {
  const m = new THREE.MeshBasicMaterial({color: new THREE.Color(color).multiplyScalar(k), toneMapped: false});
  m.set = (c, kk = 1) => { m.color.set(c).multiplyScalar(kk); };
  return m;
}

// ---------------------------------------------------------------- shapes

const e0 = new THREE.Euler(), q0 = new THREE.Quaternion(), m0 = new THREE.Matrix4(), v0 = new THREE.Vector3(), s0 = new THREE.Vector3();

/** Collects shapes per material and makes one mesh of each material. */
export class Build {
  constructor() { this.sets = new Map(); }
  add(mat, geo, p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1]) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone(); // (what comes in stays the caller's)
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'uv') g.deleteAttribute(k);
    g.applyMatrix4(m0.compose(v0.set(p[0], p[1], p[2]), q0.setFromEuler(e0.set(r[0], r[1], r[2])), s0.set(s[0], s[1], s[2])));
    let list = this.sets.get(mat);
    if (!list) this.sets.set(mat, list = []);
    list.push(g);
    return this;
  }
  /** A box with bevelled edges. */
  box(mat, size, p, r, bevel = Math.min(0.012, Math.min(...size) * 0.22), seg = 2) {
    return this.add(mat, new RoundedBoxGeometry(size[0], size[1], size[2], seg, bevel), p, r);
  }
  /** A cylinder along y (turn it by r); r0 top, r1 bottom. */
  cyl(mat, r0, r1, h, p, r, n = 28, open = false) { return this.add(mat, new THREE.CylinderGeometry(r0, r1, h, n, 1, open), p, r); }
  ring(mat, R, r, p, rot, n = 40) { return this.add(mat, new THREE.TorusGeometry(R, r, 10, n), p, rot); }
  tube(mat, pts, r, n = 48) { return this.add(mat, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), n, r, 9)); }
  /** Bolts at points, their heads along z (or turned). */
  bolts(mat, pts, rad = 0.006, rot = [Math.PI / 2, 0, 0]) { for (const p of pts) this.cyl(mat, rad, rad, rad * 0.9, p, rot, 6); return this; }
  into(parent, {cast = true, name = 'part'} = {}) {
    const out = [];
    for (const [mat, list] of this.sets) {
      const mesh = new THREE.Mesh(mergeGeometries(list, false), mat);
      for (const g of list) g.dispose();
      mesh.name = name; mesh.castShadow = cast; mesh.receiveShadow = cast;
      mesh.userData.keep = true;
      if (!cast) mesh.userData.noCast = true;
      parent.add(mesh); out.push(mesh);
    }
    this.sets.clear();
    return out;
  }
}

/** Random numbers from a seed. */
export function rng(seed) {
  let s = (Math.abs(Math.round(seed * 7919)) % 2147483646) + 13;
  return () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
}
export function seedOf(text) { let h = 7; for (const c of String(text)) h = (h * 31 + c.charCodeAt(0)) % 100003; return h; }

/** Smooth value noise on a plane, about −1..1. */
export function noise2(x, y, seed = 0) {
  const h = (i, j) => { const s = Math.sin(i * 127.1 + j * 311.7 + seed * 74.7) * 43758.5453; return (s - Math.floor(s)) * 2 - 1; };
  const i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  return (h(i, j) * (1 - u) + h(i + 1, j) * u) * (1 - v) + (h(i, j + 1) * (1 - u) + h(i + 1, j + 1) * u) * v;
}

// ---------------------------------------------------------------- the ores

/** How each ore looks: rock colour, a fresh cut, sparks, and its material. */
export const ORES = {
  ice: {rock: 0x9fc6dc, fresh: 0xd9f3ff, spark: 0xdff6ff, rough: 0.16, metal: 0.02, glow: 0x3f86a8, glowK: 0.1},
  ore_fe: {rock: 0x7d4a33, fresh: 0xc06a3f, spark: 0xffb566, rough: 0.7, metal: 0.25, glow: 0, glowK: 0},
  ore_ti: {rock: 0x5d6572, fresh: 0xb9c6d8, spark: 0xffe2b0, rough: 0.3, metal: 0.7, glow: 0, glowK: 0},
  ore_cu: {rock: 0x3f7f68, fresh: 0xd98a5a, spark: 0xffc07a, rough: 0.5, metal: 0.4, glow: 0, glowK: 0},
  ore_li: {rock: 0xcfbfd6, fresh: 0xfff4ff, spark: 0xffb6d8, rough: 0.34, metal: 0.02, glow: 0x7a5a80, glowK: 0.06},
  crystal: {rock: 0x7a4fc4, fresh: 0xd2b0ff, spark: 0xc79bff, rough: 0.12, metal: 0.1, glow: 0x8a4dff, glowK: 0.55},
};
export function oreMat(good) {
  const o = ORES[good] ?? ORES.ore_fe;
  return cached(`lb_ore:${good}`, () => new THREE.MeshStandardMaterial({
    color: 0xffffff, vertexColors: true, roughness: o.rough, metalness: o.metal, flatShading: true,
    emissive: new THREE.Color(o.glow), emissiveIntensity: o.glowK,
  }));
}

/** A flat-faceted stone of radius 1: a ball cut by planes, in the colours of an ore. */
export function oreGeometry(good, seed) {
  return cached(`lb_stone:${good}:${seed}`, () => {
    const o = ORES[good] ?? ORES.ore_fe;
    const rnd = rng(seed + 3);
    const c = new THREE.Color(), rock = new THREE.Color(o.rock), fresh = new THREE.Color(o.fresh);
    if (good === 'crystal') {
      // A cluster of six-sided crystals on a small root.
      const list = [];
      for (let i = 0; i < 9; i++) {
        const h = 0.7 + rnd() * 1.1, r = 0.13 + rnd() * 0.12;
        const body = new THREE.CylinderGeometry(r, r * 0.86, h, 6, 1).toNonIndexed(), tip = new THREE.ConeGeometry(r, r * 1.7, 6, 1).toNonIndexed();
        body.translate(0, h / 2, 0); tip.translate(0, h + r * 0.85, 0);
        const lean = i === 0 ? 0.1 : 0.35 + rnd() * 0.9, turn = i * 2.4;
        for (const g of [body, tip]) {
          g.rotateZ(lean); g.rotateY(turn); g.translate(0, -0.55, 0);
          const n = g.attributes.position.count, col = new Float32Array(n * 3);
          for (let k = 0; k < n; k++) {
            const y = g.attributes.position.getY(k);
            c.copy(rock).lerp(fresh, Math.min(1, Math.max(0, (y + 0.5) / 1.6)) * 0.85);
            col.set([c.r, c.g, c.b], k * 3);
          }
          g.setAttribute('color', new THREE.BufferAttribute(col, 3));
          g.deleteAttribute('uv'); list.push(g);
        }
      }
      const g = mergeGeometries(list, false); g.computeVertexNormals();
      return g;
    }
    const g = new THREE.IcosahedronGeometry(1, 3);
    const p = g.attributes.position, v = new THREE.Vector3();
    const cuts = Array.from({length: good === 'ice' || good === 'ore_li' ? 9 : 14}, () => ({
      n: new THREE.Vector3(rnd() * 2 - 1, rnd() * 2 - 1, rnd() * 2 - 1).normalize(), d: 0.6 + rnd() * 0.3,
    }));
    const col = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i += 3) {
      const mid = new THREE.Vector3();
      let cut = 0;
      for (let k = 0; k < 3; k++) {
        v.fromBufferAttribute(p, i + k);
        for (const [ci, q] of cuts.entries()) { const over = v.dot(q.n) - q.d; if (over > 0) { v.addScaledVector(q.n, -over * 0.94); if (over > 0.05) cut = ci % 3 === 0 ? 1 : cut; } }
        p.setXYZ(i + k, v.x, v.y * 0.82, v.z);
        mid.add(v);
      }
      mid.multiplyScalar(1 / 3);
      const n = noise2(mid.x * 2.7 + 9, mid.y * 2.7 + mid.z * 1.9, seed);
      c.copy(rock).lerp(fresh, Math.min(1, Math.max(0, (cut ? 0.78 : 0.16) + n * 0.3)));
      for (let k = 0; k < 3; k++) col.set([c.r, c.g, c.b], (i + k) * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.deleteAttribute('uv');
    g.computeVertexNormals();
    return g;
  });
}
/** A chunk of ore (or a cluster of crystals) as a thing: the same drawing that lies on the ground and in the hand. */
export const chunkMesh = (t = {}) => thingMesh(t.kind === 'crystal' || t.good === 'crystal' ? 'crystal' : 'chunk', t);

// ---------------------------------------------------------------- metal that cools

/** The colour of hot metal by its temperature, °C, into a basic or a standard material. */
const HOT = [[20, 0x000000], [480, 0x120200], [650, 0x5a0d02], [850, 0xc42e06], [1050, 0xff6a12], [1300, 0xffa93a], [1600, 0xffdf9a], [1900, 0xfff6e4]];
const hotA = new THREE.Color(), hotB = new THREE.Color();
export function hotColor(temp, out = new THREE.Color()) {
  let i = 0;
  while (i < HOT.length - 2 && temp > HOT[i + 1][0]) i++;
  const k = Math.min(1, Math.max(0, (temp - HOT[i][0]) / (HOT[i + 1][0] - HOT[i][0])));
  return out.copy(hotA.set(HOT[i][1])).lerp(hotB.set(HOT[i + 1][1]), k);
}
/** A metal whose glow follows heat(temp). */
export function hotMetal(color = 0x9aa4b2, rough = 0.36) {
  const m = new THREE.MeshStandardMaterial({color, roughness: rough, metalness: 0.85, emissive: 0x000000, emissiveIntensity: 1});
  let was = -1;
  m.heat = (t) => {
    if (Math.abs(t - was) < 4) return;
    was = t;
    hotColor(t, m.emissive);
    m.emissiveIntensity = t > 500 ? 0.6 + 2.2 * Math.min(1, (t - 500) / 1200) : 0.6;
  };
  return m;
}

// ---------------------------------------------------------------- screens

/** A small screen: a canvas on a plate, drawn anew at most ten times a second and only when its key changes. */
export class Screen {
  constructor(w, h, mw, mh, bg = '#071218') {
    this.panel = createPanel({w, h, bg});
    this.tex = new THREE.CanvasTexture(this.panel.canvas);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    this.tex.anisotropy = 8;
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(mw, mh), new THREE.MeshBasicMaterial({map: this.tex, toneMapped: false}));
    this.mesh.userData.noCast = true; this.mesh.userData.keep = true;
    this.panel.onto(this.mesh, this.tex);
    this.key = null; this.t = -1e9; this.draws = 0;
  }
  draw(key, t, fn) {
    if (key === this.key || (t - this.t < 0.1 && t >= this.t)) return false;
    this.key = key; this.t = t; this.draws++;
    this.panel.draw(fn, {t});
    return true;
  }
}

/** A plate with words or numbers, painted once. */
export function plate(text, mw, mh, {bg = null, fg = '#20262c', size = 0.62, w = 512, weight = 700, sub = null, glow = false} = {}) {
  const h = Math.round(w * mh / mw);
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const x = cv.getContext('2d', {willReadFrequently: true});
  if (bg) { x.fillStyle = bg; x.beginPath(); x.roundRect(0, 0, w, h, h * 0.12); x.fill(); }
  x.fillStyle = fg; x.textAlign = 'center'; x.textBaseline = 'middle';
  let s = h * (sub ? size * 0.72 : size);
  const font = (k) => `${weight} ${k}px Inter, "Segoe UI", Roboto, Arial, sans-serif`;
  x.font = font(s);
  const tw = x.measureText(text).width;
  if (tw > w * 0.9) { s *= w * 0.9 / tw; x.font = font(s); }
  x.fillText(text, w / 2, sub ? h * 0.36 : h * 0.53);
  if (sub) { x.font = font(h * 0.24); x.globalAlpha = 0.8; x.fillText(sub, w / 2, h * 0.76); }
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const mat = glow
    ? new THREE.MeshBasicMaterial({map: tex, transparent: true, toneMapped: false, depthWrite: false})
    : new THREE.MeshStandardMaterial({map: tex, transparent: true, roughness: 0.6, metalness: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2});
  const m = new THREE.Mesh(new THREE.PlaneGeometry(mw, mh), mat);
  m.userData.noCast = true; m.userData.keep = true; m.renderOrder = 2;
  return m;
}

// ---------------------------------------------------------------- motes: sparks and dust

/** Points that fly in arcs in their parent's frame (y up): sparks (they glow) or dust. */
export class Motes {
  constructor(parent, n, {size = 0.02, glow = true, gravity = 1.62} = {}) {
    this.n = n; this.i = 0; this.live = 0; this.gravity = gravity;
    this.p = new Float32Array(n * 3); this.c = new Float32Array(n * 4);
    this.v = new Float32Array(n * 3); this.t = new Float32Array(n); this.life = new Float32Array(n).fill(1);
    this.a = new Float32Array(n); this.floor = new Float32Array(n).fill(-1e9);
    const g = this.geo = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.p, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('color', new THREE.BufferAttribute(this.c, 4).setUsage(THREE.DynamicDrawUsage));
    this.points = new THREE.Points(g, new THREE.PointsMaterial({
      size, map: glowTexture(), vertexColors: true, transparent: true, depthWrite: false, sizeAttenuation: true, toneMapped: !glow,
      blending: glow ? THREE.AdditiveBlending : THREE.NormalBlending,
    }));
    this.points.frustumCulled = false; this.points.visible = false;
    this.points.userData.noCast = true; this.points.userData.keep = true;
    this.t.fill(9);
    parent.add(this.points);
  }
  emit(x, y, z, vx, vy, vz, life, color, alpha = 1, floor = -1e9) {
    const i = this.i; this.i = (i + 1) % this.n;
    this.p[i * 3] = x; this.p[i * 3 + 1] = y; this.p[i * 3 + 2] = z;
    this.v[i * 3] = vx; this.v[i * 3 + 1] = vy; this.v[i * 3 + 2] = vz;
    this.t[i] = 0; this.life[i] = life; this.a[i] = alpha; this.floor[i] = floor;
    this.c[i * 4] = color.r; this.c[i * 4 + 1] = color.g; this.c[i * 4 + 2] = color.b; this.c[i * 4 + 3] = alpha;
    this.live = Math.max(this.live, life + 0.1);
  }
  step(dt) {
    if (this.live <= 0) { this.points.visible = false; return; }
    this.live -= dt;
    this.points.visible = true;
    const {p, v, t, life, c, a, n, floor} = this;
    for (let i = 0; i < n; i++) {
      if (t[i] > life[i]) { c[i * 4 + 3] = 0; continue; }
      t[i] += dt;
      v[i * 3 + 1] -= this.gravity * dt;
      p[i * 3] += v[i * 3] * dt; p[i * 3 + 1] += v[i * 3 + 1] * dt; p[i * 3 + 2] += v[i * 3 + 2] * dt;
      if (p[i * 3 + 1] < floor[i]) { p[i * 3 + 1] = floor[i]; v[i * 3 + 1] *= -0.3; v[i * 3] *= 0.5; v[i * 3 + 2] *= 0.5; }
      const k = 1 - t[i] / life[i];
      c[i * 4 + 3] = a[i] * Math.max(0, k);
    }
    this.geo.attributes.position.needsUpdate = true;
    this.geo.attributes.color.needsUpdate = true;
  }
}

/**
 * Sparks: short lines of light from where a grain is back along its way, thin
 * as a wire, falling by the moon's gravity. The same calls as Motes.
 */
export class Sparks {
  constructor(parent, n, {width = 0.0022, tail = 0.034, gravity = 1.62} = {}) {
    Object.assign(this, {n, i: 0, live: 0, tail, gravity});
    this.p = new Float32Array(n * 3); this.v = new Float32Array(n * 3); this.t = new Float32Array(n).fill(9); this.life = new Float32Array(n).fill(1); this.a = new Float32Array(n); this.c = new Float32Array(n * 3); this.floor = new Float32Array(n).fill(-1e9);
    const g = this.geo = new THREE.BufferGeometry(), idx = [], side = new Float32Array(n * 4), dyn = (k, s) => { const a = new THREE.BufferAttribute(new Float32Array(n * 4 * s), s).setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); return a; };
    this.A = dyn('position', 3); this.B = dyn('aTo', 3); this.T = dyn('aTint', 4);
    for (let i = 0; i < n; i++) { side.set([1, -1, 1, -1], i * 4); idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 2, i * 4 + 1, i * 4 + 3); }
    g.setAttribute('aSide', new THREE.BufferAttribute(side, 1)); g.setIndex(idx);
    this.points = new THREE.Mesh(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: {uW: {value: width}},
      vertexShader: `
        #include <common>
        #include <logdepthbuf_pars_vertex>
        attribute vec3 aTo; attribute vec4 aTint; attribute float aSide; uniform float uW; varying vec4 vT; varying float vS;
        void main() {
          vec4 mvPosition = modelViewMatrix * vec4(position, 1.0); vec3 q = (modelViewMatrix * vec4(aTo, 1.0)).xyz, d = mvPosition.xyz - q;
          vec3 s = cross(d, mvPosition.xyz); float l = length(s);
          // Never thinner than about a pixel and a half.
          mvPosition.xyz += (l > 1e-7 ? s / l : vec3(0.0)) * aSide * max(uW, -mvPosition.z * 0.0011);
          vT = aTint; vS = aSide; gl_Position = projectionMatrix * mvPosition;
          #include <logdepthbuf_vertex>
        }`,
      fragmentShader: `
        #include <common>
        #include <logdepthbuf_pars_fragment>
        varying vec4 vT; varying float vS;
        void main() {
          #include <logdepthbuf_fragment>
          float k = 1.0 - vS * vS; gl_FragColor = vec4(vT.rgb * (0.35 + 0.65 * k), vT.a * (0.25 + 0.75 * k));
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }));
    this.points.frustumCulled = false; this.points.visible = false; this.points.renderOrder = 6;
    this.points.userData.noCast = true; this.points.userData.keep = true;
    parent.add(this.points);
  }
  emit(x, y, z, vx, vy, vz, life, color, alpha = 1, floor = -1e9) {
    const i = this.i; this.i = (i + 1) % this.n;
    this.p[i * 3] = x; this.p[i * 3 + 1] = y; this.p[i * 3 + 2] = z; this.v[i * 3] = vx; this.v[i * 3 + 1] = vy; this.v[i * 3 + 2] = vz;
    this.t[i] = 0; this.life[i] = life; this.a[i] = alpha; this.floor[i] = floor; this.c[i * 3] = color.r; this.c[i * 3 + 1] = color.g; this.c[i * 3 + 2] = color.b;
    this.live = Math.max(this.live, life + 0.1);
  }
  step(dt) {
    if (this.live <= 0) { this.points.visible = false; return; }
    this.live -= dt; this.points.visible = true;
    const {p, v, t, life, a, c, n, floor, tail} = this, A = this.A.array, B = this.B.array, T = this.T.array;
    for (let i = 0; i < n; i++) {
      const q = i * 12, w = i * 16;
      if (t[i] > life[i]) { if (T[w + 3] || T[w + 11]) for (const k of [3, 7, 11, 15]) T[w + k] = 0; continue; }
      t[i] += dt; v[i * 3 + 1] -= this.gravity * dt;
      for (let k = 0; k < 3; k++) p[i * 3 + k] += v[i * 3 + k] * dt;
      if (p[i * 3 + 1] < floor[i]) { p[i * 3 + 1] = floor[i]; v[i * 3 + 1] *= -0.45; v[i * 3] *= 0.6; v[i * 3 + 2] *= 0.6; }
      const s = Math.min(tail, t[i]), f = Math.max(0, 1 - t[i] / life[i]), hot = 1.2 + 3.2 * f;
      for (let k = 0; k < 3; k++) { const h = p[i * 3 + k], z = h - v[i * 3 + k] * s; A[q + k] = A[q + 3 + k] = h; A[q + 6 + k] = A[q + 9 + k] = z; B[q + k] = B[q + 3 + k] = z; B[q + 6 + k] = B[q + 9 + k] = 2 * z - h; } // aTo lies behind each end on the same line
      for (let e = 0; e < 4; e++) { T[w + e * 4] = c[i * 3] * hot; T[w + e * 4 + 1] = c[i * 3 + 1] * hot; T[w + e * 4 + 2] = c[i * 3 + 2] * hot; T[w + e * 4 + 3] = a[i] * Math.min(1, f * 1.6) * (e < 2 ? 1 : 0.1); }
    }
    this.A.needsUpdate = this.B.needsUpdate = this.T.needsUpdate = true;
  }
}

// ---------------------------------------------------------------- sounds

const env = (E, dest, t, peak, a, d) => { const g = E.gain(0); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(1e-4, t + a + d); g.connect(dest); return g; };
const tone = (E, dest, t, type, f0, f1, dur, peak, a = 0.004) => { const o = E.ac.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur); o.connect(env(E, dest, t, peak, a, dur)); o.start(t); o.stop(t + a + dur + 0.05); };
const hiss = (E, dest, t, kind, type, f0, f1, Q, dur, peak, a = 0.003) => { const s = E.ac.createBufferSource(); s.buffer = E.N[kind]; const f = E.filt(type, f0, Q); f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(10, f1), t + dur); s.connect(f); f.connect(env(E, dest, t, peak, a, dur)); s.start(t, Math.random() * 1.5); s.stop(t + a + dur + 0.05); };
const open = (E, o) => {
  const g = E.gain(o.gain ?? 1);
  let tail = g;
  if (o.pos) {
    const p = E.ac.createPanner(); p.panningModel = 'equalpower'; p.rolloffFactor = 0;
    const l = Math.hypot(...o.pos) || 1; p.positionX.value = o.pos[0] / l; p.positionY.value = o.pos[1] / l; p.positionZ.value = o.pos[2] / l;
    g.connect(p); tail = p;
  }
  tail.connect(E.buses.sfx.g);
  return g;
};

Object.assign(SHOTS, {
  /** The rock snaps: a crack opens a little more (o.k how deep, 0..1). */
  lbSnap(E, t, o) {
    const d = open(E, o), k = o.k ?? 0.5;
    hiss(E, d, t, 'white', 'highpass', 2600 - 900 * k, 1200, 0.8, 0.05 + 0.05 * k, 0.4, 0.0006);
    tone(E, d, t, 'sine', 210 - 70 * k, 70, 0.12 + 0.08 * k, 0.35);
    for (let i = 0; i < 3; i++) hiss(E, d, t + 0.03 + i * 0.03, 'white', 'bandpass', 3600 - i * 600, 2400, 4, 0.03, 0.12, 0.0006);
  },
  /** The lump is off: a deep crack through the suit's gloves, crumbs. */
  lbBreak(E, t, o) {
    const d = open(E, o);
    hiss(E, d, t, 'white', 'highpass', 900, 400, 0.7, 0.28, 0.5, 0.001);
    tone(E, d, t, 'sine', 88, 36, 0.7, 0.75, 0.003);
    for (let i = 0; i < 9; i++) hiss(E, d, t + 0.05 + i * 0.045 + Math.random() * 0.03, 'white', 'bandpass', 2200 + Math.random() * 2600, 1800, 3, 0.03, 0.14, 0.0008);
  },
  /** A lump shatters: glass and gravel. */
  lbShatter(E, t, o) {
    const d = open(E, o);
    hiss(E, d, t, 'white', 'highpass', 3200, 900, 0.7, 0.4, 0.6, 0.0008);
    tone(E, d, t, 'triangle', 420, 90, 0.3, 0.4, 0.002);
    for (let i = 0; i < 14; i++) tone(E, d, t + i * 0.03 + Math.random() * 0.03, 'sine', 1800 + Math.random() * 3200, 1400, 0.08, 0.07, 0.001);
  },
  /** A stone lands on dust, on steel (o.steel) or in a box. */
  lbThud(E, t, o) {
    const d = open(E, o), k = o.k ?? 1;
    tone(E, d, t, 'sine', 120, 48, 0.16, 0.5 * k);
    hiss(E, d, t, 'brown', 'lowpass', 700, 200, 0.8, 0.14, 0.5 * k, 0.002);
    if (o.steel) for (const [f, a] of [[310, 0.16], [742, 0.09], [1490, 0.05]]) tone(E, d, t, 'sine', f, f * 0.99, 0.5, a * k, 0.002);
  },
  /** A lever, a switch, a latch of a machine. */
  lbClick(E, t, o) {
    const d = open(E, o);
    hiss(E, d, t, 'white', 'highpass', 2200, 2200, 0.8, 0.018, 0.35, 0.0006);
    tone(E, d, t, 'sine', o.f ?? 240, 150, 0.06, 0.22, 0.001);
    hiss(E, d, t + 0.045, 'white', 'bandpass', 1500, 1300, 2, 0.02, 0.2, 0.0006);
  },
  /** The scale has settled: two clear notes; the receipt's little printer. */
  lbWeigh(E, t, o) { const d = open(E, o); tone(E, d, t, 'sine', 1174, 1174, 0.12, 0.08); tone(E, d, t + 0.1, 'sine', 1568, 1568, 0.22, 0.08); },
  lbPrint(E, t, o) {
    const d = open(E, o);
    for (let i = 0; i < 12; i++) hiss(E, d, t + i * 0.055, 'white', 'bandpass', 2700 + (i % 3) * 300, 2500, 5, 0.03, 0.16, 0.001);
    hiss(E, d, t + 0.72, 'white', 'highpass', 3500, 2000, 0.8, 0.07, 0.2, 0.001);
  },
  /** Metal meets the mould: a sizzle that dies. */
  lbSizzle(E, t, o) { const d = open(E, o); hiss(E, d, t, 'white', 'highpass', 5200, 2600, 0.7, 1.4, 0.22, 0.02); hiss(E, d, t, 'pink', 'bandpass', 900, 500, 1, 0.8, 0.2, 0.02); },
  /** The ram strikes: the whole floor feels it. */
  lbStrike(E, t, o) {
    const d = open(E, o);
    tone(E, d, t, 'sine', 74, 30, 0.7, 0.95, 0.002);
    hiss(E, d, t, 'brown', 'lowpass', 900, 120, 0.8, 0.35, 0.9, 0.001);
    for (const [f, a] of [[188, 0.22], [431, 0.13], [977, 0.08], [2140, 0.04]]) tone(E, d, t, 'sine', f, f * 0.985, 0.9, a, 0.001);
    hiss(E, d, t + 0.16, 'pink', 'bandpass', 3200, 900, 0.8, 0.5, 0.12, 0.02);
  },
});

const mk = (E) => ({
  src: [],
  noise(kind) { const s = E.noise(kind); this.src.push(s); return s; },
  osc(type, f) { const o = E.osc(type, f); this.src.push(o); return o; },
  to(...ns) { for (let i = 0; i < ns.length - 1; i++) ns[i].connect(ns[i + 1]); return ns[ns.length - 1]; },
});
Object.assign(VOICES, {
  /** The drill: a motor that sinks under the load, the bit's rattle in the rock. p: f, load 0..1, bite 0..1. */
  lbDrill: {bus: 'sfx', make(E, g) {
    const k = mk(E);
    const a = k.osc('sawtooth', 92), b = k.osc('square', 46), lp = E.filt('lowpass', 900, 1.4);
    k.to(a, E.gain(0.24), lp, g); k.to(b, E.gain(0.12), lp);
    const am = E.gain(0.5), grind = E.filt('bandpass', 1500, 0.9), gg = E.gain(0.0001);
    k.to(k.noise('white'), grind, am, gg, g);
    const lf = k.osc('sawtooth', 23), lg = E.gain(0.5); lf.connect(lg); lg.connect(am.gain);
    const low = E.gain(0.0001); k.to(k.noise('brown'), E.filt('lowpass', 210), low, g);
    return {sources: k.src, set(p, t, last) {
      const f = p.f ?? 92;
      ramp(a.frequency, f, t, 0.05, last, 'a'); ramp(b.frequency, f / 2, t, 0.05, last, 'b'); ramp(lf.frequency, f / 4, t, 0.05, last, 'l');
      ramp(lp.frequency, 700 + 1500 * (p.load ?? 0), t, 0.06, last, 'lp');
      ramp(grind.frequency, 2300 - 1200 * (p.load ?? 0), t, 0.06, last, 'gr');
      ramp(gg.gain, 0.0001 + 0.9 * (p.bite ?? 0), t, 0.05, last, 'gg'); ramp(low.gain, 0.0001 + 1.1 * (p.bite ?? 0), t, 0.05, last, 'lo');
    }};
  }},
  /** The crucible: a hum of the coil, the melt's bubbling with the blow. p: heat, blow, liquid 0..1. */
  lbCrucible: {bus: 'sfx', spatial: true, make(E, g) {
    const k = mk(E);
    const hum = E.gain(0.0001), o = k.osc('sawtooth', 98), o2 = k.osc('sine', 196);
    k.to(o, E.filt('lowpass', 420), hum, g); k.to(o2, hum);
    const roar = E.gain(0.0001); k.to(k.noise('brown'), E.filt('lowpass', 480), roar, g);
    const jet = E.gain(0.0001), jf = E.filt('bandpass', 2600, 0.8); k.to(k.noise('white'), jf, jet, g);
    const bub = E.gain(0.0001), bf = E.filt('bandpass', 420, 3); k.to(k.noise('pink'), bf, bub, g);
    const l = k.osc('sine', 7.3), lg = E.gain(170); l.connect(lg); lg.connect(bf.frequency);
    return {sources: k.src, set(p, t, last) {
      ramp(hum.gain, 0.0001 + 0.3 * (p.heat ?? 0), t, 0.12, last, 'h'); ramp(o.frequency, 90 + 30 * (p.heat ?? 0), t, 0.12, last, 'hf');
      ramp(roar.gain, 0.0001 + 0.5 * (p.liquid ?? 0), t, 0.2, last, 'r');
      ramp(jet.gain, 0.0001 + 0.24 * (p.blow ?? 0), t, 0.1, last, 'j');
      ramp(bub.gain, 0.0001 + 1.2 * (p.blow ?? 0) * (p.liquid ?? 0), t, 0.15, last, 'b');
    }};
  }},
  /** Liquid metal that pours: a heavy, bright rush. */
  lbPour: {bus: 'sfx', spatial: true, make(E, g) {
    const k = mk(E);
    k.to(k.noise('brown'), E.filt('lowpass', 700), E.gain(1), g);
    k.to(k.noise('white'), E.filt('bandpass', 3400, 0.7), E.gain(0.14), g);
    return {sources: k.src};
  }},
  /** The press's pump and the ram on its way. p: f. */
  lbRam: {bus: 'sfx', spatial: true, make(E, g) {
    const k = mk(E);
    const o = k.osc('sawtooth', 60), lp = E.filt('lowpass', 520, 2);
    k.to(o, lp, E.gain(0.6), g); k.to(k.noise('pink'), E.filt('bandpass', 1900, 1.2), E.gain(0.2), g);
    return {sources: k.src, set(p, t, last) { ramp(o.frequency, p.f ?? 60, t, 0.05, last, 'f'); }};
  }},
  /** Water out of a valve into a tray. p: lp. */
  lbWater: {bus: 'sfx', spatial: true, make(E, g) {
    const k = mk(E);
    const f = E.filt('bandpass', 1500, 0.8); k.to(k.noise('pink'), f, E.gain(1), g);
    return {sources: k.src, set(p, t, last) { ramp(f.frequency, p.f ?? 1500, t, 0.08, last, 'f'); }};
  }},
});
