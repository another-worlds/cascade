// How a vein looks. An outcrop of broken rock stands out of the wall that the
// place already has (its real depth and its light are read off the place's own
// triangles), six lumps of ore sit in it in their hollows, each with a bright
// crack; dark cracks open with the work; a piece that came off shows its cut
// faces. The paint is that of the places (region/look.mjs), so the vein and
// the wall are one stone; only the lamps of the pool light it as well.
import * as THREE from 'three';
import {clamp} from '../../game/math.mjs';
import {placeMaterial, PAT} from '../look.mjs';
import {PATTERN} from '../looks/build.mjs';
import looksLight from '../../../models/looks_light.json';
import {ORES, noise2, rng} from './kit.mjs';

/** How far a lump stands out of the wall, about, m. */
export const HEADROOM = 0.2;
/** The middle level of the outcrop: where a lump's foot is. */
const SOLE = 0.05;

/** The ore's colour in the wall (as pieces.mjs paints it), how much of it shows, its gloss. */
const STONE = {
  ice: {c: 0xbfe0ee, hi: 0xe6f6ff, pat: PAT.ice, r: 0.3, soft: 0xf2fbff},
  ore_fe: {c: 0x9a5a3c, hi: 0xc98a62, pat: PAT.ore, r: 0.9, soft: 0xd98b5c},
  ore_ti: {c: 0x7c8796, hi: 0xc3cedd, pat: PAT.ore, r: 0.9, soft: 0xdfe8f4},
  ore_cu: {c: 0xb5703c, hi: 0xe0a070, pat: PAT.ore, r: 0.9, soft: 0x5fb79a},
  ore_li: {c: 0xb9a9c9, hi: 0xf0e6f8, pat: PAT.ore, r: 0.8, soft: 0xffffff},
  crystal: {c: 0x6a4fae, hi: 0x9a78e0, pat: PAT.ore, r: 0.8, soft: 0xb58cff},
};
export const stoneOf = (good) => STONE[good] ?? STONE.ore_fe;

// ---------------------------------------------------------------- the material

let MAT = null;
/** The places' own paint that the lamps of the pool light too: `aMat.w` says how much. */
export function veinMaterial() {
  if (MAT) return MAT;
  const base = placeMaterial('solid'), HOLD = '/* the lamps */';
  const m = MAT = new THREE.MeshStandardMaterial({color: 0xffffff, roughness: 1, metalness: 1});
  m.name = 'labour:vein';
  m.onBeforeCompile = (sh, r) => {
    sh.fragmentShader = sh.fragmentShader.replace('#include <lights_fragment_begin>', HOLD);
    base.onBeforeCompile(sh, r);
    const lights = THREE.ShaderChunk.lights_fragment_begin
      .replace(/getDirectionalLightInfo\([^;]*\);/, '$&\n\tdirectLight.color *= 1.0 - step(0.75, vIn);\n\t#if NUM_DIR_LIGHT_SHADOWS == 0\n\t\tdirectLight.color *= 1.0 - step(0.25, vIn);\n\t#endif')
      .replace(/getPointLightInfo\([^;]*\);/, '$&\n\tdirectLight.color *= vPm.w / 255.0;')
      .replace(/getSpotLightInfo\([^;]*\);/, '$&\n\tdirectLight.color *= vPm.w / 255.0 * (1.0 - step(0.25, vIn) * step(40.0, spotLight.distance));'); // beams of cars stop at the walls, as in look.mjs
    sh.fragmentShader = sh.fragmentShader.replace(HOLD, lights);
  };
  m.customProgramCacheKey = () => 'labour:vein';
  return m;
}

const b8 = (x) => (x <= 0 ? 0 : x >= 1 ? 255 : Math.round(x * 255));
/** A mesh in the making with the attributes of the places' paint. */
class Skin {
  constructor() { this.pos = []; this.nor = []; this.col = []; this.lit = []; this.mat = []; this.uv = []; this.idx = []; this.n = 0; this.P = {c: new THREE.Color(1, 1, 1), r: 0.9, m: 0, pat: 0, lamp: 1, lit: [0.3, 0.3, 0.3, 1], room: 0}; }
  /** p, normal, [u, v] m of the pattern, light × k. */
  v(p, n, u, v, k = 1) {
    const q = this.P, c = q.c, l = q.lit, e = Math.sqrt(k);
    this.pos.push(p[0], p[1], p[2]); this.nor.push(n[0], n[1], n[2]);
    this.col.push(b8(Math.sqrt(c.r) * e), b8(Math.sqrt(c.g) * e), b8(Math.sqrt(c.b) * e), b8(q.room));
    this.lit.push(b8(l[0] * e), b8(l[1] * e), b8(l[2] * e), b8(l[3] * k)); this.mat.push(b8(q.r), b8(q.m), q.pat, b8(q.lamp)); this.uv.push(u, v);
    return this.n++;
  }
  t(a, b, c) { this.idx.push(a, b, c); }
  /** A flat polygon, its corners anticlockwise; `off` moves the pattern. */
  poly(pts, n, T, B, s, off, k = 1) {
    const f = pts.map((p) => this.v(p, n, dot3(p, T) * s + off[0], dot3(p, B) * s + off[1], typeof k === 'function' ? k(p) : k));
    for (let i = 2; i < f.length; i++) this.t(f[0], f[i - 1], f[i]);
  }
  geometry() {
    const g = new THREE.BufferGeometry(), A = (n, a, s, norm) => g.setAttribute(n, new THREE.BufferAttribute(a, s, norm));
    A('position', new Float32Array(this.pos), 3, false); A('normal', new Float32Array(this.nor), 3, false);
    A('aCol', new Uint8Array(this.col), 4, true); A('aLit', new Uint8Array(this.lit), 4, true); A('aMat', new Uint8Array(this.mat), 4, true); A('aUv', new Float32Array(this.uv), 2, false);
    g.setIndex(this.n > 65535 ? new THREE.BufferAttribute(new Uint32Array(this.idx), 1) : new THREE.BufferAttribute(new Uint16Array(this.idx), 1));
    return g;
  }
}
const dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit3 = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const cross3 = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

// ---------------------------------------------------------------- the wall that is there

const ROCK = new Uint8Array(256);
for (const p of [PAT.rock, PAT.ore, PAT.ice, PAT.slag]) ROCK[p] = 1;
/** The value of a job that is made in steps, all of it now. */
export const whole = (job) => { let r; do r = job.next(); while (!r.done); return r.value; };
/** The rock in a mesh of a place, in either of the two paints (look.mjs, looks/material.mjs), the light as look.mjs keeps it. */
function paintOf(o) {
  const A = o.geometry?.attributes, name = o.material?.name ?? '';
  if (!o.geometry?.index || !A?.aLit || !A.aCol) return null;
  const C = A.aCol.array, L = A.aLit.array;
  if (!C) return null; // its numbers are only on the card: there is no rock in it (region/slim.mjs)
  if (name === 'region:solid' && A.aMat) { const M = A.aMat.array; return {o, rock: (v) => ROCK[M[v * 4 + 2]], light: (v, out) => out.push(L[v * 4] / 255, L[v * 4 + 1] / 255, L[v * 4 + 2] / 255, L[v * 4 + 3] / 255), room: (v) => (C[v * 4 + 3] > 127 ? 1 : 0)}; }
  if (name.startsWith('look:') && A.aPar) { const k = Math.sqrt(looksLight.range / 4) / 255; return {o, look: true, rock: (v) => C[v * 4 + 3] === PATTERN.rock, light: (v, out) => out.push(L[v * 3] * k, L[v * 3 + 1] * k, L[v * 3 + 2] * k, 0.95), room: () => 0}; }
  return null;
}
/**
 * The look of the camp (looks/field.mjs, vein) lays a ring of stones over the
 * straight edge of a flat face. The outcrop has an edge of its own: the stones
 * that stand in it are taken out of the mesh, whole ones only. In steps.
 */
function* clearRing(I, P, e, F) {
  const w = F.w / 2 + 0.26, h = F.h / 2 + 0.26, seen = new Set(), at = (j, q) => e[q] * P[j] + e[4 + q] * P[j + 1] + e[8 + q] * P[j + 2] + e[12 + q];
  let from = 0, a = null, b = null, any = false;
  // One stone: a run of small sheets, each of which touches one before it.
  const done = (to) => {
    if (a && Math.abs(a[0] + b[0]) < 2 * w && Math.abs(a[1] + b[1]) < 2 * h && Math.abs(a[2] + b[2]) < 0.8 && Math.max(b[0] - a[0], b[1] - a[1], b[2] - a[2]) < 1) { I.fill(I[from], from, to); any = true; }
    a = null; seen.clear();
  };
  for (let i = 0; i < I.length;) {
    let k = i, top = -1; // one sheet: triangles on common corners
    do { top = Math.max(top, I[k], I[k + 1], I[k + 2]); k += 3; } while (k < I.length && Math.min(I[k], I[k + 1], I[k + 2]) <= top);
    const j0 = I[i] * 3;
    if (k - i > 60 || Math.abs(at(j0, 0)) > w + 0.7 || Math.abs(at(j0, 1)) > h + 0.7 || Math.abs(at(j0, 2)) > 1) { if (a) done(i); } else {
      const keys = []; let touch = false;
      for (let n = i; n < k; n++) { const j = I[n] * 3, x = at(j, 0), y = at(j, 1), z = at(j, 2), key = (Math.round((x + 8) * 1000) * 20000 + Math.round((y + 8) * 1000)) * 20000 + Math.round((z + 8) * 1000); keys.push([key, x, y, z]); touch ||= seen.has(key); }
      if (a && !touch) done(i);
      if (!a) { a = [9, 9, 9]; b = [-9, -9, -9]; from = i; }
      for (const q of keys) { seen.add(q[0]); for (let n = 0; n < 3; n++) { a[n] = Math.min(a[n], q[n + 1]); b[n] = Math.max(b[n], q[n + 1]); } }
    }
    if (i % 45000 > k % 45000) yield;
    i = k;
  }
  if (a) done(I.length);
  return any;
}
/** The rock near a face stays in the page after it is on the card (region/slim.mjs): wallOf reads it when the eyes come near. */
export function keepRock(group, F) {
  if (!group) return;
  const at = new THREE.Vector3(...F.spot.pos).applyMatrix4((group.updateWorldMatrix(true, true), group.matrixWorld)), c = new THREE.Vector3();
  group.traverse((o) => {
    if (!paintOf(o)) return;
    const g = o.geometry;
    if (!g.boundingSphere) g.computeBoundingSphere();
    if (c.copy(g.boundingSphere.center).applyMatrix4(o.matrixWorld).distanceTo(at) <= g.boundingSphere.radius + 4) g.userData.keep = true;
  });
}
/**
 * The wall behind a face in the face's frame (x right, y up, z out), read off
 * the triangles of rock or ice of the built place:
 * (x, y) → {z, lit: [r, g, b, ao] as the paint stores it, room}. In steps.
 */
export function* wallOf(group, F) {
  const near = [], w = F.w / 2 + 0.6, h = F.h / 2 + 0.6, FAR = 7; // no triangle of a wall is longer
  if (group) {
    const list = [], inv = new THREE.Matrix4().makeBasis(new THREE.Vector3(...F.right), new THREE.Vector3(0, 1, 0), new THREE.Vector3(...F.n)).setPosition(...F.spot.pos), m = new THREE.Matrix4(), c = new THREE.Vector3();
    group.updateWorldMatrix(true, true);
    inv.premultiply(group.matrixWorld).invert();
    group.traverse((o) => { const q = paintOf(o); if (q) list.push(q); });
    for (const {o, rock, light, room, look} of list) {
      const g = o.geometry, P = g.attributes.position.array, I = g.index.array, e = m.multiplyMatrices(inv, o.matrixWorld).elements;
      if (!g.boundingSphere) g.computeBoundingSphere();
      if (c.copy(g.boundingSphere.center).applyMatrix4(m).length() > g.boundingSphere.radius + 3) continue;
      if (look && (yield* clearRing(I, P, e, F))) g.index.needsUpdate = true;
      for (let i = 0; i < I.length; i += 3) {
        if (i % 30000 === 29997) yield;
        const v = I[i];
        if (!rock(v) || v === I[i + 1]) continue;
        const X = P[v * 3], Y = P[v * 3 + 1], Z = P[v * 3 + 2], x0 = e[0] * X + e[4] * Y + e[8] * Z + e[12], y0 = e[1] * X + e[5] * Y + e[9] * Z + e[13];
        if (x0 > w + FAR || x0 < -w - FAR || y0 > h + FAR || y0 < -h - FAR) continue;
        const q = [], lit = []; let l = 9, r = -9, b = 9, u = -9, f = 9;
        for (let k = 0; k < 3; k++) {
          const j = I[i + k], X = P[j * 3], Y = P[j * 3 + 1], Z = P[j * 3 + 2], x = e[0] * X + e[4] * Y + e[8] * Z + e[12], y = e[1] * X + e[5] * Y + e[9] * Z + e[13], z = e[2] * X + e[6] * Y + e[10] * Z + e[14];
          q.push(x, y, z); l = Math.min(l, x); r = Math.max(r, x); b = Math.min(b, y); u = Math.max(u, y); f = Math.min(f, Math.abs(z));
          light(j, lit);
        }
        if (l > w || r < -w || b > h || u < -h || f > 1.6) continue;
        const d = (q[4] - q[1]) * (q[6] - q[0]) - (q[3] - q[0]) * (q[7] - q[1]); // the area as the eye before the face sees it
        if (Math.abs(d) > 1e-6) near.push({q, d, lit, room: room(v)});
      }
    }
  }
  return (x, y) => {
    let best = null;
    for (const t of near) {
      const q = t.q, b1 = ((q[4] - q[1]) * (x - q[0]) - (q[3] - q[0]) * (y - q[1])) / t.d, b2 = -((q[7] - q[1]) * (x - q[0]) - (q[6] - q[0]) * (y - q[1])) / t.d; // of the third corner, of the second
      if (b1 < -1e-3 || b2 < -1e-3 || b1 + b2 > 1.001) continue;
      const b0 = 1 - b1 - b2, z = q[2] * b0 + q[5] * b2 + q[8] * b1;
      if (z < 0.6 && (!best || z > best.z)) best = {z, lit: [0, 1, 2, 3].map((j) => t.lit[j] * b0 + t.lit[4 + j] * b2 + t.lit[8 + j] * b1), room: t.room};
    }
    return best ?? {z: 0, lit: [0.32, 0.32, 0.33, 0.9], room: 0, none: true};
  };
}

// ---------------------------------------------------------------- the outcrop

/** A slab in the wall: a flat top at `h` over the plane, shoulders, steep broken sides; planes in its own frame. */
function slab(rnd, size, h, tilt, deep) {
  const out = [], plane = (a, slope, at) => { const n = unit3([Math.cos(a) * slope, Math.sin(a) * slope, 1]); return {n, d: n[2] * at * slope}; };
  const tx = (rnd() - 0.5) * tilt, ty = (rnd() - 0.5) * tilt, tn = unit3([-tx, -ty, 1]), m = 5 + Math.floor(rnd() * 3), t0 = rnd() * 6;
  out.push({n: tn, d: tn[2] * h});
  for (let i = 0; i < m; i++) { const s = 0.9 + rnd() * 2.2; out.push(plane(t0 + (i + 0.7 * rnd()) / m * Math.PI * 2, s, size * (0.72 + 0.4 * rnd()) + h / s)); }
  for (let i = 0; i < 3; i++) { const s = 0.3 + rnd() * 0.35; out.push(plane(t0 + (i + rnd()) / 3 * Math.PI * 2, s, (h * 1.05 + size * 0.42 * s) / s)); }
  out.push({n: [0, 0, -1], d: 0.06 + deep, skip: true});
  return out;
}
/**
 * The rock round the lumps: slabs of broken stone that stand out of the wall
 * and go back into it at a ragged edge, low in the hollows under the lumps,
 * small stones between. All of it stays before the plane of the wall that is
 * there: a real hollow behind that plane would not be seen. One mesh in the
 * face's frame, made in steps.
 */
export function* reliefGeometry(F, lumps, wall, seed) {
  const o = stoneOf(F.good), K = new Skin(), rnd = rng(seed + 61), ice = o.pat === PAT.ice;
  const ore = new THREE.Color(o.c), hi = new THREE.Color(o.hi), rock = new THREE.Color(0x8b867e);
  const W = F.w + 0.24, H = F.h + 0.26, nx = Math.round(W / 0.31), ny = Math.round(H / 0.31);
  const off = (x, y) => lumps.reduce((m, l) => Math.min(m, Math.hypot(x - l.u, y - l.v) / l.r), 9);
  const body = (planes, x, y, z, w, rich, scale, low) => {
    Object.assign(K.P, {lit: w.lit, room: w.room, r: ice ? 0.3 : 0.9, lamp: 1, pat: o.pat});
    for (const f of facets(planes, 1)) {
      if (f.skip) continue;
      for (const p of plates(f, rnd, f.pts.length > 4 ? 1 : 0)) {
        K.P.c.copy(ore).lerp(hi, rich * 0.35 * p.tone).lerp(rock, ice ? 0 : (1 - rich) * 0.5 * p.tone); K.P.m = ice ? 0.12 * (1 - rich) * p.tone : clamp(rich * (0.75 + 0.5 * p.tone), 0, 1);
        K.poly(p.pts.map((q) => [q[0] + x, q[1] + y, q[2] + z]), p.n, f.t, f.b, scale, [rnd() * 9, rnd() * 9], (q) => clamp(0.5 + (q[2] - z) / low, 0.42, 1));
      }
    }
  };
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    yield;
    let x = ((i + 0.5) / nx - 0.5) * W + (rnd() - 0.5) * 0.2, y = ((j + 0.5) / ny - 0.5) * H + (rnd() - 0.5) * 0.2;
    // No straight side, no corners: the outline swings out and in round the middle.
    const e = ((x / W * 2) ** 4 + (y / H * 2) ** 4) ** 0.25, a = Math.atan2(y / H, x / W), k = 1 + 0.5 * clamp(e - 0.5, 0, 0.5) * noise2(Math.cos(a) * 1.6 + 5, Math.sin(a) * 1.6 + 5, seed + 7);
    x *= k; y *= k;
    const d = off(x, y), size = 0.17 + 0.13 * rnd(), r = rnd();
    // The edge is ragged: a slab is missing here, one sticks out there.
    if (e > 0.74 && d > 1.15 && r < (e - 0.66) * 1.7) continue;
    const h = d < 0.95 ? 0.016 + 0.022 * rnd() : Math.min(0.035 + 0.13 * rnd() * (1.25 - 0.7 * e), 0.03 + 0.15 * clamp((d - 0.95) / 0.8, 0, 1));
    const band = 1 - Math.abs(noise2(x * 1.4 + y * 0.7, y * 2.2, seed + 33)) * 2.4;
    const w = wall(x, y);
    body(slab(rnd, size, h, d < 0.95 ? 0.1 : 0.36, clamp(-w.z, 0, 0.9)), x, y, 0, w, clamp(d < 0.95 ? 1 : 0.42 + 0.42 * band + 0.7 * clamp(1.7 - d, 0, 1), 0.18, 1), 2.6, 0.12);
  }
  // Crystals of the ore in the hollows between the slabs, a few at the edge.
  for (let i = 0, n = 0; i < 160 && n < 11; i++) {
    const x = (rnd() - 0.5) * W * 1.02, y = (rnd() - 0.5) * H * 1.02, d = off(x, y);
    if (d < 1.04 || d > 1.34) continue;
    n++;
    yield;
    const w = wall(x, y), m = 3 + Math.floor(rnd() * 4), big = 0.8 + 0.7 * rnd(), a0 = rnd() * 6;
    for (let k = 0; k < m; k++) {
      const a = a0 + k * 2.4, lean = k ? 0.35 + 0.5 * rnd() : 0.15;
      K.P.c.copy(hi).lerp(new THREE.Color(o.soft), 0.25 + 0.75 * rnd()); K.P.r = ice ? 0.12 : 0.24; K.P.m = 0; K.P.pat = PAT.none; K.P.lit = F.good === 'crystal' ? glow(K.P.c) : w.lit; K.P.room = w.room;
      prism(K, [x + Math.cos(a) * 0.016 * k * big, y + Math.sin(a) * 0.016 * k * big, 0.035], unit3([Math.cos(a) * lean, Math.sin(a) * lean, 1]), (k ? 0.08 + 0.07 * rnd() : 0.16 + 0.05 * rnd()) * big, (0.011 + 0.011 * rnd()) * big);
    }
  }
  // Small stones, most of them along the edge.
  for (let i = 0; i < 46; i++) {
    const s = 0.035 + 0.075 * rnd() ** 1.5, a = rnd() * Math.PI * 2, c = Math.cos(a), q = Math.sin(a), k = (i % 4 ? 0.86 + 0.24 * rnd() : 0.2 + 0.6 * rnd()) / (c ** 4 + q ** 4) ** 0.25, x = c * k * W / 2, y = q * k * H / 2;
    if (off(x, y) < 1.05 + s) continue;
    yield;
    const w = wall(x, y), own = rnd() < 0.6;
    body(pieceOf(seed + i * 17, [s * 1.2, s * 0.9, s * (0.7 + 0.5 * rnd())], 10), x, y, Math.min(0, w.z) + (k < 0.86 ? 0.045 : 0) - s * 0.1, w, own ? 1 : 0.2, 4.4, s * 1.2);
  }
  return K.geometry();
}

// ---------------------------------------------------------------- a cut body

/** The faces of a body cut by planes {n, d} (n·p ≤ d): [{n, t, b, pts, i}]. */
export function facets(planes, big = 1) {
  const out = [];
  planes.forEach((P, i) => {
    const n = P.n, t = unit3(Math.abs(n[1]) < 0.9 ? cross3([0, 1, 0], n) : cross3([1, 0, 0], n)), b = cross3(n, t);
    const at = (x, y) => [n[0] * P.d + (t[0] * x + b[0] * y) * big, n[1] * P.d + (t[1] * x + b[1] * y) * big, n[2] * P.d + (t[2] * x + b[2] * y) * big];
    let pts = [at(-1, -1), at(1, -1), at(1, 1), at(-1, 1)];
    for (const Q of planes) { if (Q === P) continue; pts = cut(pts, Q); if (pts.length < 3) return; }
    out.push({n, t, b, pts, i, skip: P.skip});
  });
  return out;
}
const SIDE = new Float64Array(64);
/** What of a polygon is on the inner side of a plane. */
function cut(pts, Q) {
  const n = pts.length, q = Q.n;
  let any = false;
  for (let i = 0; i < n; i++) { const p = pts[i], d = SIDE[i] = p[0] * q[0] + p[1] * q[1] + p[2] * q[2] - Q.d; if (d > 0) any = true; }
  if (!any) return pts;
  const out = [];
  for (let i = 0; i < n; i++) {
    const j = i + 1 < n ? i + 1 : 0, a = pts[i], da = SIDE[i], db = SIDE[j];
    if (da <= 0) out.push(a);
    if ((da < 0 && db > 0) || (da > 0 && db < 0)) { const b = pts[j], k = da / (da - db); out.push([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]); }
  }
  return out;
}
/** A face broken into a few plates: each its own tone and a little turned. */
export function plates(f, rnd, n = 2) {
  let list = [f.pts];
  const c = [0, 1, 2].map((k) => f.pts.reduce((s, p) => s + p[k], 0) / f.pts.length);
  for (let q = 0; q < n; q++) {
    const a = rnd() * Math.PI * 2, d = [0, 1, 2].map((k) => f.t[k] * Math.cos(a) + f.b[k] * Math.sin(a)), o = dot3(c, d) + (rnd() - 0.5) * 0.05, m = d.map((v) => -v), next = [];
    for (const p of list) for (const h of [cut(p, {n: d, d: o}), cut(p, {n: m, d: -o})]) if (h.length > 2) next.push(h);
    list = next;
  }
  return list.map((pts) => { const x = (rnd() - 0.5) * 0.24, y = (rnd() - 0.5) * 0.24; return {pts, n: unit3([0, 1, 2].map((k) => f.n[k] + f.t[k] * x + f.b[k] * y)), tone: rnd()}; });
}

// ---------------------------------------------------------------- the lumps

/** The planes that cut a lump: a top, a ring of shoulders, a ring of steep sides. */
function cutOf(l) {
  if (l.cut) return l.cut;
  const rnd = rng(l.seed + 5), H = 0.1 + 0.3 * l.r, out = [];
  const plane = (a, slope, at) => { const n = unit3([Math.cos(a) * slope, Math.sin(a) * slope, 1]); return {n, d: n[2] * at * slope}; }; // z = (at − x·cos a − y·sin a)·slope
  const tx = (rnd() - 0.5) * 0.5, ty = (rnd() - 0.5) * 0.5, tn = unit3([-tx, -ty, 1]);
  out.push({n: tn, d: tn[2] * H});
  for (let i = 0; i < 5; i++) { const s = 0.5 + rnd() * 0.45; out.push(plane((i + 0.75 * rnd()) / 5 * Math.PI * 2, s, (H * (1.12 + 0.25 * rnd())) / s)); }
  for (let i = 0; i < 8; i++) out.push(plane((i + 0.6 * rnd()) / 8 * Math.PI * 2, 1.7 + rnd() * 1.9, l.r * (0.86 + 0.15 * rnd())));
  for (const P of out) P.d += P.n[2] * SOLE; // it sits on the outcrop, not on the wall
  out.push({n: [0, 0, -1], d: -0.004, skip: true});
  return (l.cut = out);
}
/** How far a lump's surface stands out at a point of it (its own frame). */
export function domeAt(l, x, y) {
  let z = 9;
  for (const P of cutOf(l)) if (P.n[2] > 0) z = Math.min(z, (P.d - P.n[0] * x - P.n[1] * y) / P.n[2]);
  return Math.max(0.004, z);
}

/**
 * A lump with its crack and the cracks that open: one mesh. The last part of
 * the index is the open cracks, in their order: `base` is where they begin.
 */
export const lumpGeometry = (l, good) => whole(lumpSteps(l, good));
/** The same in steps. */
export function* lumpSteps(l, good, w = {lit: [0.3, 0.3, 0.3, 1], room: 0}) {
  const o = stoneOf(good), K = new Skin(), rnd = rng(l.seed + 21), soft = clamp(0.5 - l.res * 4.2, 0, 1), ice = o.pat === PAT.ice;
  const ore = new THREE.Color(o.c), hi = new THREE.Color(o.hi), sc = new THREE.Color(o.soft), rock = new THREE.Color(0x8b867e);
  Object.assign(K.P, {lit: w.lit, room: w.room, pat: o.pat, lamp: 1});
  for (const f of facets(cutOf(l))) {
    if (f.skip) continue;
    for (const p of plates(f, rnd, f.pts.length > 4 ? 2 : 1)) {
      K.P.c.copy(ore).lerp(hi, 0.25 + 0.5 * p.tone).lerp(sc, soft * 0.4);
      if (!ice && p.tone < 0.16) K.P.c.lerp(rock, 0.6);
      K.P.r = ice ? 0.3 : 0.85; K.P.m = ice ? 0 : 0.72 + 0.4 * p.tone;
      K.poly(p.pts, p.n, f.t, f.b, 4.2, [rnd() * 9, rnd() * 9], (q) => clamp(0.35 + (q[2] - SOLE + 0.02) / 0.13, 0.35, 1));
    }
  }
  yield;
  if (good === 'crystal') yield* prisms(K, l, rnd);
  const {seam, open} = crackLines(l);
  yield;
  Object.assign(K.P, {pat: PAT.none, r: 0.5, m: 0, lamp: 1});
  K.P.c.setRGB(0.006, 0.007, 0.009); K.P.lit = [0, 0, 0, 1];
  ribbon(K, l, seam, 0.0025, 1.9);
  // The bright crack shines a little by itself: it is what the eyes look for.
  K.P.c.setRGB(1, 1, 1);
  const s = sc.clone().multiplyScalar(good === 'crystal' ? 1.5 : ice ? 0.55 : 0.62); K.P.lit = [s.r, s.g, s.b].map((v) => Math.min(1, Math.sqrt(v / 4))).concat(1);
  ribbon(K, l, seam, 0.0045, 1);
  K.P.c.setRGB(0.006, 0.007, 0.009); K.P.lit = [0, 0, 0, 1];
  const base = K.idx.length;
  for (let i = 0; i < open.length; i += 4) { yield; ribbon(K, l, open.slice(i, i + 4), 0.0035, 1); }
  yield;
  const g = K.geometry(); g.userData.base = base;
  g.setDrawRange(0, base);
  return g;
}
/** The light a crystal of the «crystal» vein gives by itself. */
const glow = (c) => [c.r, c.g, c.b].map((v) => Math.sqrt(v * 0.5 / 4)).concat(1);
/** One six-sided crystal: its foot, its axis, its length and its half width. */
function prism(K, at, ax, h, r) {
  const t = unit3(cross3(ax, [0.3, 1, 0.1])), b = cross3(ax, t), P = [];
  for (let k = 0; k < 6; k++) { const q = k / 6 * Math.PI * 2; P.push({n: [0, 1, 2].map((j) => t[j] * Math.cos(q) + b[j] * Math.sin(q)), d: r}, {n: unit3([0, 1, 2].map((j) => (t[j] * Math.cos(q) + b[j] * Math.sin(q)) * 0.78 + ax[j] * 0.62)), d: h * 0.62 * 0.98 + r * 0.32}); }
  P.push({n: ax.map((v) => -v), d: 0.02, skip: true});
  for (const f of facets(P, 0.4)) { if (f.skip) continue; K.poly(f.pts.map((q) => [q[0] + at[0], q[1] + at[1], q[2] + at[2]]), f.n, f.t, f.b, 1, [0, 0], (q) => clamp(0.35 + (q[2] - at[2]) * 6, 0.35, 1)); }
}
/** Six-sided crystals out of the root. */
function* prisms(K, l, rnd) {
  const c = new THREE.Color();
  for (let i = 0; i < 13; i++) {
    const a = i * 2.4, d = l.r * 0.8 * Math.sqrt((i + 0.15) / 13), x = Math.cos(a) * d, y = Math.sin(a) * d, z = domeAt(l, x, y) - 0.02, h = 0.07 + rnd() * 0.13, r = 0.013 + rnd() * 0.017;
    const ax = unit3([Math.cos(a) * d / l.r + (rnd() - 0.5) * 0.3, Math.sin(a) * d / l.r + (rnd() - 0.5) * 0.3, 1]);
    c.set(rnd() < 0.3 ? 0xd2b0ff : 0x9a5cf0); K.P.c.copy(c).multiplyScalar(0.8); K.P.pat = PAT.none; K.P.r = 0.08; K.P.m = 0; K.P.lit = glow(c);
    prism(K, [x, y, z], ax, h, r);
    if (i % 3 === 2) yield;
  }
}

/** Ribbons on a lump along lines [[x, y], …] of half width w, thinner to the ends. */
function ribbon(K, l, lines, lift, wide) {
  const N = [0, 0, 1];
  for (const {pts, w} of lines) {
    const P = [];
    // Short steps: the ribbon follows every edge of the lump.
    for (let i = 0; i + 1 < pts.length; i++) { const n = Math.max(1, Math.ceil(Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]) / 0.016)); for (let k = 0; k < n; k++) P.push([pts[i][0] + (pts[i + 1][0] - pts[i][0]) * k / n, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * k / n]); }
    P.push(pts.at(-1));
    let last = null;
    P.forEach((p, i) => {
      const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1, h = w * wide * (1 - 0.8 * i / P.length);
      const q = [1, -1].map((s) => { const x = p[0] - dy / L * h * s, y = p[1] + dx / L * h * s; return K.v([x, y, Math.max(domeAt(l, x, y), domeAt(l, p[0], p[1]) - 0.004) + lift], N, 0, 0); });
      if (last) { K.t(last[1], q[1], last[0]); K.t(last[0], q[1], q[0]); }
      last = q;
    });
  }
}

/** The crack of a lump (where the bit goes in easier) and the cracks that open with the work. */
function crackLines(l) {
  const ca = Math.cos(l.a), sa = Math.sin(l.a), rnd = rng(l.seed + 11);
  const on = (s, o) => [ca * s - sa * (l.o + o), sa * s + ca * (l.o + o)];
  const inside = ([x, y]) => domeAt(l, x, y) > SOLE + 0.012;
  const seam = [];
  for (const dir of [1, -1]) {
    const pts = [];
    for (let i = 0; i <= 11; i++) { const p = on(dir * i / 11 * l.r, i ? (rnd() - 0.5) * 0.03 : 0); if (!inside(p)) break; pts.push(p); }
    if (pts.length > 1) seam.push({pts, w: 0.0068});
  }
  // Out from the crack, in the order they open.
  const open = [];
  for (let b = 0; b < 12; b++) {
    const s = (rnd() - 0.5) * 1.5 * l.r * Math.min(1, 0.3 + b / 9);
    let p = on(s, 0), a = l.a + (b % 2 ? 1 : -1) * (0.5 + rnd() * 1.1);
    const pts = [p];
    for (let i = 0; i < 8; i++) { a += (rnd() - 0.5) * 1.1; p = [p[0] + Math.cos(a) * 0.027, p[1] + Math.sin(a) * 0.027]; if (!inside(p)) break; pts.push(p); }
    if (pts.length > 2) open.push({pts, w: 0.0052});
  }
  return {seam, open};
}

// ---------------------------------------------------------------- what comes off

/** The planes of a loose piece: a rough egg of the half sizes `s`. */
export function pieceOf(seed, s, n = 15) {
  const rnd = rng(seed), out = [];
  for (let i = 0; i < n; i++) {
    const y = 1 - (i + 0.5) / n * 2, a = i * 2.39996 + rnd() * 0.7, r = Math.sqrt(1 - y * y), m = unit3([Math.cos(a) * r + (rnd() - 0.5) * 0.3, y + (rnd() - 0.5) * 0.3, Math.sin(a) * r + (rnd() - 0.5) * 0.3]);
    out.push({n: m, d: Math.hypot(m[0] * s[0], m[1] * s[1], m[2] * s[2]) * (0.86 + 0.2 * rnd())});
  }
  return out;
}
const crumbGeos = {};
/** A crumb of the wall, about 1 m wide (to be scaled). */
export function crumbGeometry(good, i) {
  const key = `${good}:${i}`;
  if (crumbGeos[key]) return crumbGeos[key];
  const o = stoneOf(good), K = new Skin(), rnd = rng(i * 31 + 7), ore = new THREE.Color(o.c), hi = new THREE.Color(o.hi), rock = new THREE.Color(0x6e6a64);
  Object.assign(K.P, {pat: PAT.none, lamp: 1, r: o.pat === PAT.ice ? 0.15 : 0.6, m: 0.12, lit: [0.22, 0.22, 0.22, 1]});
  for (const f of facets(pieceOf(i * 77 + 3, [1.1, 0.75, 0.9], 9), 4)) { K.P.c.copy(rnd() < 0.45 ? rock : ore).lerp(hi, rnd() * 0.5); K.poly(f.pts, f.n, f.t, f.b, 1, [0, 0]); }
  return (crumbGeos[key] = K.geometry());
}
/**
 * A piece of ore as a thing (things.mjs's kit): cut faces of fresh ore, some
 * of the wall's rock still on it. Positions, normals and colours a corner.
 */
export function pieceGeometry(good, seed, s) {
  const o = stoneOf(good), look = ORES[good] ?? ORES.ore_fe, rnd = rng(seed + 9), pos = [], nor = [], col = [], am = [];
  const ore = new THREE.Color(o.c), hi = new THREE.Color(o.hi), soft = new THREE.Color(o.soft), rock = new THREE.Color(0x5d5953), c = new THREE.Color(), ice = o.pat === PAT.ice;
  let low = 0;
  const F = facets(pieceOf(seed, s), 1);
  for (const f of F) for (const p of f.pts) low = Math.min(low, p[1]);
  F.forEach((f, i) => {
    const crust = !ice && i % 4 === 1; // a side that was in the wall
    for (const p of plates(f, rnd, 2)) {
      if (crust) c.copy(rock).multiplyScalar(0.75 + 0.5 * p.tone); else c.copy(ore).lerp(hi, 0.2 + 0.75 * p.tone);
      if (!crust && p.tone > 0.86) c.lerp(soft, 0.7);
      const M = crust ? [0.95, 0, 0] : ice ? [0.1, 0, 0.04] : [clamp(look.rough * (0.6 + 0.5 * p.tone), 0.12, 1), look.metal * 0.75, 0.02];
      for (let k = 2; k < p.pts.length; k++) for (const q of [p.pts[0], p.pts[k - 1], p.pts[k]]) { const d = 0.72 + 0.28 * clamp((q[1] - low) / 0.05, 0, 1); pos.push(q[0], q[1] - low, q[2]); nor.push(...p.n); col.push(c.r * d, c.g * d, c.b * d); am.push(...M); }
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  return {geo: g, col: new THREE.Float32BufferAttribute(col, 3), am: new THREE.Float32BufferAttribute(am, 3)};
}
