// The player's own arms: a gloved hand and the suit's sleeve, one skinned mesh
// a side. The glove is made at start by numbers: a smooth union of round cones
// (palm, fingers, thumb) turned into a mesh by surface nets, its skin weights
// from the nearest phalanges; the plates, the wrist ring and the sleeve are
// turned and bevelled bodies in the same mesh. Palette of the wristband's arm
// (wrist/model.mjs): the two are one body and are never drawn together.
//
// Right hand's own frame, m: the wrist at 0, fingers along −z, the back of the
// hand +y, the thumb at −x. The left hand is its mirror in x.
import * as THREE from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {Kit, bbox, lathe, solidMaterial} from '../things.mjs';

export const UPPER = 0.30, FORE = 0.27;
const GLOVE = {c: 0x2b3037, r: 0.74, m: 0}, PALM = {c: 0x3a424b, r: 0.86, m: 0}, SLEEVE = {c: 0x59636e, r: 0.76, m: 0.02}, PLATE = {c: 0x6a747f, r: 0.5, m: 0.04}, STEEL = {c: 0x8d98a2, r: 0.34, m: 0.85}, ORANGE = {c: 0xe8752a, r: 0.5, m: 0}, BAND = {c: 0x1b1f24, r: 0.6, m: 0};

/** Fingers: the knuckle, the turn to the side at rest (radians, + to the little finger), lengths and radii of the phalanges. */
export const FINGERS = [
  {name: 'index', k: [-0.0305, 0.002, -0.092], yaw: -0.17, L: [0.043, 0.027, 0.0225], r: [0.0121, 0.0111, 0.0103, 0.0090]},
  {name: 'middle', k: [-0.0100, 0.004, -0.0965], yaw: -0.045, L: [0.047, 0.031, 0.0235], r: [0.0123, 0.0113, 0.0104, 0.0091]},
  {name: 'ring', k: [0.0108, 0.0025, -0.0925], yaw: 0.085, L: [0.043, 0.029, 0.0230], r: [0.0117, 0.0108, 0.0100, 0.0088]},
  {name: 'little', k: [0.0300, -0.0015, -0.0835], yaw: 0.235, L: [0.034, 0.021, 0.0205], r: [0.0106, 0.0098, 0.0091, 0.0081]},
];
/** The thumb: its root and the rest directions of its three bones. */
const nrm = (v) => { const l = Math.hypot(...v); return v.map((x) => x / l); };
export const THUMB = {k: [-0.0195, -0.0095, -0.0215], L: [0.046, 0.033, 0.027], r: [0.0172, 0.0140, 0.0126, 0.0104], dir: [nrm([-0.62, -0.24, -0.74]), nrm([-0.50, -0.20, -0.84]), nrm([-0.40, -0.18, -0.90])]};

/** Joint points of a finger at rest: knuckle, two joints, tip. */
function chain(f) {
  const d = [Math.sin(f.yaw), 0, -Math.cos(f.yaw)], out = [f.k];
  for (const L of f.L) { const p = out.at(-1); out.push(p.map((x, i) => x + d[i] * L)); }
  return out;
}
const CH = FINGERS.map(chain);
const TH = (() => { const out = [THUMB.k]; THUMB.L.forEach((L, i) => out.push(out.at(-1).map((x, j) => x + THUMB.dir[i][j] * L))); return out; })();

// ---------- the skin: distances ----------

/** Distance to a round cone from a to b with radii ra, rb. */
function cone(p, a, b, ra, rb) {
  const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], px = p[0] - a[0], py = p[1] - a[1], pz = p[2] - a[2];
  const l2 = bx * bx + by * by + bz * bz;
  let t = (px * bx + py * by + pz * bz) / l2; t = t < 0 ? 0 : t > 1 ? 1 : t;
  const x = px - bx * t, y = py - by * t, z = pz - bz * t;
  return Math.sqrt(x * x + y * y + z * z) - (ra + (rb - ra) * t);
}
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const WR = [0, -0.001, 0.012]; // where the wrist narrows
function dPalm(p) {
  // Four bones of the palm with the flesh between them, flatter than round.
  const q = [p[0], p[1] * 1.12, p[2]];
  let d = cone(q, [-0.015, -0.002, -0.012], CH[0][0], 0.0215, 0.0148);
  d = smin(d, cone(q, [-0.005, 0, -0.012], CH[1][0], 0.022, 0.0152), 0.016);
  d = smin(d, cone(q, [0.006, 0, -0.012], CH[2][0], 0.022, 0.0147), 0.016);
  d = smin(d, cone(q, [0.0165, -0.002, -0.012], CH[3][0], 0.0205, 0.0138), 0.016);
  // The heel under the little finger.
  d = smin(d, cone(q, [0.018, -0.010, -0.018], [0.026, -0.008, -0.062], 0.0165, 0.013), 0.018);
  // The wrist, oval.
  const w = [p[0], p[1] * 1.28, p[2]];
  d = smin(d, cone(w, [0, WR[1], 0.05], [0, WR[1], -0.008], 0.0315, 0.0305), 0.018);
  return d;
}
function dThumb(p) {
  let d = cone(p, TH[0], TH[1], THUMB.r[0] + 0.0035, THUMB.r[1]);
  d = smin(d, cone(p, TH[1], TH[2], THUMB.r[1], THUMB.r[2]), 0.004);
  return smin(d, cone(p, TH[2], TH[3], THUMB.r[2], THUMB.r[3]), 0.004);
}
function dFinger(p, i) {
  const c = CH[i], r = FINGERS[i].r;
  let d = cone(p, c[0], c[1], r[0], r[1]);
  d = smin(d, cone(p, c[1], c[2], r[1] + 0.0006, r[2]), 0.004);
  return smin(d, cone(p, c[2], c[3], r[2] + 0.0004, r[3]), 0.004);
}
function dHand(p) {
  const a = smin(dPalm(p), dThumb(p), 0.020);
  let d = a;
  for (let i = 0; i < 4; i++) d = Math.min(d, smin(a, dFinger(p, i), 0.010));
  return d;
}

/** The skin as a mesh: surface nets over a grid, pulled onto the surface; bones 0 forearm, 1 hand, 2… fingers, 14… thumb. */
function skin(h = 0.00245) {
  const lo = [-0.098, -0.052, -0.222], hi = [0.075, 0.036, 0.05];
  const n = [0, 1, 2].map((i) => Math.ceil((hi[i] - lo[i]) / h) + 1);
  const F = new Float32Array(n[0] * n[1] * n[2]).fill(1);
  const id = (x, y, z) => x + n[0] * (y + n[1] * z);
  const at = (x, y, z) => [lo[0] + x * h, lo[1] + y * h, lo[2] + z * h];
  // Coarse blocks first: far from the skin nothing is measured.
  const B = 4, far = B * h * 0.9 + 0.006;
  for (let z = 0; z < n[2]; z += B) for (let y = 0; y < n[1]; y += B) for (let x = 0; x < n[0]; x += B) {
    const c = dHand(at(x + B / 2, y + B / 2, z + B / 2)), skip = Math.abs(c) > far;
    for (let k = z; k < Math.min(z + B, n[2]); k++) for (let j = y; j < Math.min(y + B, n[1]); j++) for (let i = x; i < Math.min(x + B, n[0]); i++) F[id(i, j, k)] = skip ? Math.sign(c) : dHand(at(i, j, k));
  }
  // Open at the wrist: the sleeve goes over it.
  const V = [], cell = new Int32Array(F.length).fill(-1), idx = [];
  const C = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]];
  const E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  for (let z = 0; z < n[2] - 1; z++) for (let y = 0; y < n[1] - 1; y++) for (let x = 0; x < n[0] - 1; x++) {
    let m = 0; const f = [];
    for (let i = 0; i < 8; i++) { const v = F[id(x + C[i][0], y + C[i][1], z + C[i][2])]; f.push(v); if (v < 0) m |= 1 << i; }
    if (m === 0 || m === 255) continue;
    let sx = 0, sy = 0, sz = 0, c = 0;
    for (const [a, b] of E) {
      if ((f[a] < 0) === (f[b] < 0)) continue;
      const t = f[a] / (f[a] - f[b]);
      sx += C[a][0] + (C[b][0] - C[a][0]) * t; sy += C[a][1] + (C[b][1] - C[a][1]) * t; sz += C[a][2] + (C[b][2] - C[a][2]) * t; c++;
    }
    cell[id(x, y, z)] = V.length;
    V.push(at(x + sx / c, y + sy / c, z + sz / c));
  }
  const q = (a, b, c, d, flip) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; if (flip) idx.push(a, c, b, a, d, c); else idx.push(a, b, c, a, c, d); };
  for (let z = 1; z < n[2] - 1; z++) for (let y = 1; y < n[1] - 1; y++) for (let x = 1; x < n[0] - 1; x++) {
    const a = F[id(x, y, z)] < 0;
    if (a !== F[id(x + 1, y, z)] < 0) q(cell[id(x, y - 1, z - 1)], cell[id(x, y, z - 1)], cell[id(x, y, z)], cell[id(x, y - 1, z)], !a);
    if (a !== F[id(x, y + 1, z)] < 0) q(cell[id(x - 1, y, z - 1)], cell[id(x - 1, y, z)], cell[id(x, y, z)], cell[id(x, y, z - 1)], !a);
    if (a !== F[id(x, y, z + 1)] < 0) q(cell[id(x - 1, y - 1, z)], cell[id(x, y - 1, z)], cell[id(x, y, z)], cell[id(x - 1, y, z)], !a);
  }
  const N = V.length, pos = new Float32Array(N * 3), nor = new Float32Array(N * 3);
  const e = 0.0004;
  const grad = (p) => { const g = [0, 1, 2].map((i) => { const a = p.slice(), b = p.slice(); a[i] += e; b[i] -= e; return dHand(a) - dHand(b); }); const l = Math.hypot(...g) || 1; return g.map((x) => x / l); };
  V.forEach((p, i) => {
    let g = grad(p);
    for (let s = 0; s < 2; s++) { const d = dHand(p); if (Math.abs(d) < h) p = p.map((x, j) => x - g[j] * d); g = grad(p); }
    pos.set(p, i * 3); nor.set(g, i * 3);
  });
  return {pos, nor, idx, N};
}

/** Bones of a hand: 0 upper arm, 1 forearm, 2 hand, 3 + 3·finger + j, 15 + j the thumb. */
export const BONES = 18;
const FB = (f, j) => 3 + f * 3 + j, TB = (j) => 15 + j;
/** Skin weights of a point of the glove: [[bone, weight] ×≤4]. */
function weights(p) {
  // How far along each chain, and which one is nearest.
  let best = null;
  const near = (pts, rad, kind, i) => {
    let s = 0, bd = 1e9, bs = 0;
    for (let k = 0; k + 1 < pts.length; k++) {
      const a = pts[k], b = pts[k + 1], u = b.map((x, j) => x - a[j]), L2 = u[0] ** 2 + u[1] ** 2 + u[2] ** 2, L = Math.sqrt(L2);
      let t = ((p[0] - a[0]) * u[0] + (p[1] - a[1]) * u[1] + (p[2] - a[2]) * u[2]) / L2; t = Math.max(k === 0 ? -0.6 : 0, Math.min(1, t));
      const d = Math.hypot(p[0] - a[0] - u[0] * t, p[1] - a[1] - u[1] * t, p[2] - a[2] - u[2] * t) - rad[k];
      if (d < bd) { bd = d; bs = s + L * t; }
      s += L;
    }
    if (!best || bd < best.d) best = {d: bd, s: bs, kind, i};
  };
  for (let i = 0; i < 4; i++) near(CH[i], FINGERS[i].r, 'f', i);
  const f = best; best = null;
  near(TH, THUMB.r, 't', 0);
  const t = best;
  const out = new Map(), put = (b, w) => { if (w > 0.004) out.set(b, (out.get(b) ?? 0) + w); };
  const along = (s, L, bone, base, w) => {
    // base → bone(0) → bone(1) → bone(2), blended over each joint.
    const j0 = smooth(-0.013, 0.010, s), j1 = smooth(L[0] - 0.0085, L[0] + 0.0085, s), j2 = smooth(L[0] + L[1] - 0.0075, L[0] + L[1] + 0.0075, s);
    put(base, w * (1 - j0)); put(bone(0), w * j0 * (1 - j1)); put(bone(1), w * j0 * j1 * (1 - j2)); put(bone(2), w * j0 * j1 * j2);
  };
  // The thumb's root grows out of the palm softly.
  const dp = Math.min(dPalm(p), dFinger(p, 0)), wt = smooth(-0.011, 0.011, dp - t.d);
  const fore = smooth(0.004, 0.034, p[2]);
  put(1, fore);
  const rest = 1 - fore;
  along(t.s + 0.012, THUMB.L, TB, 2, rest * wt);
  along(f.s, FINGERS[f.i].L, (j) => FB(f.i, j), 2, rest * (1 - wt));
  const l = [...out.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4), sum = l.reduce((a, b) => a + b[1], 0);
  return l.map(([b, w]) => [b, w / sum]);
}

/** Paint of the glove by where the skin is: rubber on the inside of the palm and fingers, cloth on the back. */
function gloveGeometry() {
  const {pos, nor, idx, N} = skin();
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setIndex(idx);
  g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(N * 2), 2));
  const k = new Kit();
  k.add(g, GLOVE);
  const col = g.attributes.color, am = g.attributes.aM, A = new THREE.Color(GLOVE.c), B = new THREE.Color(PALM.c), c = new THREE.Color();
  const si = new Uint16Array(N * 4), sw = new Float32Array(N * 4);
  for (let i = 0; i < N; i++) {
    const p = [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]], ny = nor[i * 3 + 1];
    const inner = smooth(0.1, -0.35, ny);
    c.copy(A).lerp(B, inner);
    col.setXYZ(i, c.r, c.g, c.b); am.setXYZ(i, GLOVE.r + (PALM.r - GLOVE.r) * inner, 0, 0);
    weights(p).forEach(([b, w], j) => { si[i * 4 + j] = b; sw[i * 4 + j] = w; });
  }
  g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4));
  g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
  return g;
}

/** Rigid pieces ride one bone. */
function rigid(kit, bone) {
  const g = kit.merge(), n = g.attributes.position.count, si = new Uint16Array(n * 4), sw = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) { si[i * 4] = bone; sw[i * 4] = 1; }
  g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
  return g;
}
/** The plates of the glove: over the back of the hand and over each phalanx. */
function plates() {
  const out = [];
  const k = new Kit();
  k.add(bbox(0.052, 0.0055, 0.046, 0.0025), PLATE, {p: [0.0005, 0.0215, -0.047], r: [0.035, 0, 0]});
  k.add(bbox(0.044, 0.003, 0.006, 0.0014), ORANGE, {p: [0.0005, 0.0245, -0.031], r: [0.035, 0, 0]});
  // The strap round the wrist.
  k.add(lathe([[0.0328, -0.004], [0.0345, -0.0025], [0.0345, 0.0135], [0.0328, 0.015]], 30), BAND, {p: [0, -0.0008, 0.006], r: [Math.PI / 2, 0, 0], s: [1, 1, 0.80]});
  // Closed inside by a ribbed dome: at a strongly bent wrist it fills the gap to the sleeve, and nobody looks into the ring.
  k.add(lathe([[0, 0], ...Array.from({length: 15}, (_, i) => { const t = i / 14 * Math.PI / 2; return [i === 14 ? 0 : 0.0332 * Math.cos(t) * (0.985 + 0.015 * Math.cos(i * 2.1)), 0.001 + 0.0285 * Math.sin(t)]; })], 30), BAND, {p: [0, -0.0008, 0.0150], r: [Math.PI / 2, 0, 0], s: [1, 1, 0.80]});
  k.add(bbox(0.022, 0.006, 0.015, 0.002), STEEL, {p: [0.002, 0.0275, 0.0115]});
  out.push(rigid(k, 2));
  FINGERS.forEach((f, i) => {
    const c = CH[i];
    // The knuckle's own plate rides the first phalanx.
    [[0, 0.30, 0.0185, 0.0176], [1, 0.52, 0.0150, 0.0142], [2, 0.42, 0.0128, 0.0108]].forEach(([j, at, w, l]) => {
      const a = c[j], b = c[j + 1], p = a.map((x, n) => x + (b[n] - x) * at), r = f.r[j] + (f.r[j + 1] - f.r[j]) * at, sc = f.r[0] / 0.0121;
      const kk = new Kit();
      kk.add(bbox(w * sc, 0.0042, l * (f.L[j] / FINGERS[1].L[j]), 0.0019), j === 0 ? PLATE : {...PLATE, c: 0x454d56}, {p: [p[0], p[1] + r + 0.0006, p[2]], r: [0, -f.yaw, 0]});
      out.push(rigid(kk, FB(i, j)));
    });
  });
  const kk = new Kit();
  const d = THUMB.dir[1], m = TH[1].map((x, n) => x + (TH[2][n] - x) * 0.55);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, -1), new THREE.Vector3(...d)), e = new THREE.Euler().setFromQuaternion(q);
  const up = new THREE.Vector3(-0.25, 1, 0).applyQuaternion(q).normalize();
  kk.add(bbox(0.0155, 0.0042, 0.0185, 0.0019), {...PLATE, c: 0x454d56}, {p: [m[0] + up.x * 0.0136, m[1] + up.y * 0.0136, m[2] + up.z * 0.0136], r: [e.x, e.y, e.z + 0.25]});
  out.push(rigid(kk, TB(1)));
  return out;
}
/** The sleeve from the shoulder to the wrist: cloth with folds, an armour plate on the forearm, the orange line. */
function sleeve() {
  const rows = [], S = 34, R = 74, len = UPPER + FORE;
  // t from the shoulder (z = +len) to the wrist (z = 0); the elbow at z = FORE.
  for (let i = 0; i <= R; i++) {
    const z = len * (1 - i / R) + 0.004, w = z / len;
    let r = 0.0365 + 0.019 * smooth(0.0, 0.36, w) + 0.006 * smooth(0.5, 1, w);
    const el = Math.exp(-(((z - FORE) / 0.05) ** 2));
    const fold = 0.0026 * (0.35 + 1.0 * el + 0.7 * Math.exp(-((z / 0.055) ** 2)));
    // The cuff.
    if (z < 0.022) r = 0.0385 + 0.002 * smooth(0.022, 0.016, z);
    rows.push({z, r, fold: z < 0.022 ? 0 : fold});
  }
  const pos = [], idx = [], W = S + 1;
  for (const {z, r, fold} of rows) for (let j = 0; j <= S; j++) {
    // Folds of cloth run aslant and break off, they are not rings.
    const a = j / S * Math.PI * 2, wr = 0.0011 * Math.sin(a * 3 + z * 90) * smooth(0.02, 0.05, z) + fold * Math.sin(z * 128 + 1.7 * Math.sin(a + z * 23) + 1.1 * Math.sin(2 * a - z * 37) + 0.9 * Math.sin(z * 47)) * (0.62 + 0.38 * Math.sin(a * 2 + z * 31));
    pos.push(Math.cos(a) * (r + wr), Math.sin(a) * (r + wr) * (0.84 + 0.12 * smooth(0, 0.12, z)), z);
  }
  for (let i = 0; i < R; i++) for (let j = 0; j < S; j++) { const a = i * W + j, b = a + W; idx.push(a, a + 1, b + 1, a, b + 1, b); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  // The seam's normals meet.
  const nr = g.attributes.normal;
  for (let i = 0; i <= R; i++) { const a = i * W, b = a + S, x = nr.getX(a) + nr.getX(b), y = nr.getY(a) + nr.getY(b), z = nr.getZ(a) + nr.getZ(b), l = Math.hypot(x, y, z); nr.setXYZ(a, x / l, y / l, z / l); nr.setXYZ(b, x / l, y / l, z / l); }
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2));
  const k = new Kit();
  k.add(g, SLEEVE);
  const n = pos.length / 3, si = new Uint16Array(n * 4), sw = new Float32Array(n * 4), col = g.attributes.color, dark = new THREE.Color(0x363d45);
  for (let i = 0; i < n; i++) {
    const z = pos[i * 3 + 2], up = smooth(FORE - 0.045, FORE + 0.045, z), hand = smooth(0.016, -0.02, z);
    si.set([0, 1, 2, 0], i * 4); sw.set([up, (1 - up) * (1 - hand), (1 - up) * hand, 0], i * 4);
    if (z < 0.021) col.setXYZ(i, dark.r, dark.g, dark.b);
  }
  g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
  const out = [g];
  // On the forearm: a shell on the back of the arm, a line, the steel ring of the glove's lock.
  const f = new Kit();
  f.add(lathe([[0.0385, 0], [0.0405, 0.0015], [0.0405, 0.0105], [0.0385, 0.012]], 34), STEEL, {p: [0, 0, 0.024], r: [Math.PI / 2, 0, 0], s: [1, 1, 0.86]});
  // The sleeve's own end, and the ribbed rubber of the joint in it.
  f.add(lathe([[0, 0], [0.0378, 0], [0.0378, 0.002], [0, 0.003]], 34), BAND, {p: [0, 0, 0.0075], r: [Math.PI / 2, 0, 0], s: [1, 1, 0.84]});
  f.add(lathe(Array.from({length: 25}, (_, i) => { const a = (i / 24 - 0.5) * Math.PI; return [i === 0 || i === 24 ? 0 : 0.0318 * Math.cos(a) * (0.985 + 0.015 * Math.cos(i * 2.1)), 0.0245 * Math.sin(a)]; }), 30), BAND, {p: [0, -0.0008, 0.002], r: [Math.PI / 2, 0, 0], s: [1, 1, 0.80]});
  f.add(shell(0.0515, 0.056, 0.055, 0.205, 0.95), PLATE);
  f.add(bbox(0.007, 0.0035, 0.13, 0.0015), ORANGE, {p: [0.0, 0.0535, 0.13], r: [-0.028, 0, 0]});
  f.add(bbox(0.03, 0.004, 0.02, 0.0018), BAND, {p: [0, 0.0535, 0.186], r: [-0.028, 0, 0]});
  out.push(rigid(f, 1));
  return out;
}
/** A bent plate over the back of the forearm between z0 and z1, `half` radians each way, with thickness and bevels. */
function shell(r0, r1, z0, z1, half) {
  const A = 16, prof = [[-0.004, 0], [0, 0.0012], [0.0008, 0.006], [0.0008, 0.994], [0, 0.9988], [-0.004, 1]];
  const pos = [], idx = [];
  for (const [dr, t] of prof) for (let j = 0; j <= A; j++) {
    const u = j / A, edge = Math.min(1, Math.min(u, 1 - u) * A), a = Math.PI / 2 - half + 2 * half * u, taper = 1 - 0.12 * t;
    const r = r0 + (r1 - r0) * t + (edge < 1 ? -0.004 : dr);
    pos.push(Math.cos(Math.PI / 2 + (a - Math.PI / 2) * taper) * r, Math.sin(Math.PI / 2 + (a - Math.PI / 2) * taper) * r * 0.955, z0 + (z1 - z0) * t);
  }
  const W = A + 1;
  for (let i = 0; i + 1 < prof.length; i++) for (let j = 0; j < A; j++) { const a = i * W + j, b = a + W; idx.push(a, b, b + 1, a, b + 1, a + 1); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  // Outward normals whatever the winding came to.
  const n = g.attributes.normal; let s = 0; for (let i = 0; i < n.count; i++) s += n.getX(i) * pos[i * 3] + n.getY(i) * pos[i * 3 + 1];
  if (s < 0) { for (let i = 0; i < idx.length; i += 3) { const t = idx[i]; idx[i] = idx[i + 1]; idx[i + 1] = t; } g.setIndex(idx); g.computeVertexNormals(); }
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2));
  return g;
}

let RIGHT = null;
/** The arm's geometry; the left one is the right one mirrored in x. */
function armGeometry(side) {
  if (!RIGHT) {
    RIGHT = mergeGeometries([gloveGeometry(), ...plates(), ...sleeve()], false);
    RIGHT.computeBoundingSphere();
  }
  if (side > 0) return RIGHT;
  const g = RIGHT.clone(), p = g.attributes.position, n = g.attributes.normal, ix = g.index;
  for (let i = 0; i < p.count; i++) { p.setX(i, -p.getX(i)); n.setX(i, -n.getX(i)); }
  for (let i = 0; i < ix.count; i += 3) { const a = ix.getX(i); ix.setX(i, ix.getX(i + 1)); ix.setX(i + 1, a); }
  return g;
}

let MAT = null;
/** The cloth and rubber of the arms: the things' surface with a fine weave near the eye. */
function armMaterial() {
  if (MAT) return MAT;
  MAT = solidMaterial({key: '-arm', extra: (sh) => {
    sh.vertexShader = sh.vertexShader.replace('attribute vec3 aM;', 'attribute vec3 aM;\nvarying vec3 vRest;').replace('vM = aM;', 'vM = aM; vRest = position;');
    sh.fragmentShader = sh.fragmentShader.replace('varying vec3 vM;', 'varying vec3 vM;\nvarying vec3 vRest;')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      { // a weave of 1.1 mm on cloth and rubber, gone where it would shimmer
        float px = length(fwidth(vRest)), k = smoothstep(0.00055, 0.00018, px) * smoothstep(0.55, 0.7, vM.x);
        if (k > 0.0) { vec3 w = vRest * 5700.0; vec3 b = vec3(cos(w.x + w.z), cos(w.y - w.z), cos(w.z * 0.7 + w.x)) ; normal = normalize(normal + (b - normal * dot(b, normal)) * 0.085 * k); }
      }`);
  }});
  return MAT;
}

/** An arm: {mesh, bones, side}. The bones' matrices are set by rig.mjs in the mesh's own frame. */
export function buildArm(side) {
  const mesh = new THREE.SkinnedMesh(armGeometry(side), armMaterial());
  mesh.name = side > 0 ? 'arm:right' : 'arm:left';
  mesh.frustumCulled = false;
  mesh.userData.noCast = true;
  const bones = [], inv = [];
  const bone = (m) => { const b = new THREE.Bone(); b.matrixAutoUpdate = false; bones.push(b); inv.push(m.clone().invert()); mesh.add(b); return b; };
  const X = (a) => [a[0] * side, a[1], a[2]];
  const T = (a) => new THREE.Matrix4().makeTranslation(...X(a));
  bone(T([0, 0, UPPER + FORE])); bone(T([0, 0, FORE])); bone(T([0, 0, 0]));
  FINGERS.forEach((f, i) => { const r = new THREE.Matrix4().makeRotationY(-f.yaw * side); for (let j = 0; j < 3; j++) bone(T(CH[i][j]).multiply(r)); });
  for (let j = 0; j < 3; j++) {
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, -1), new THREE.Vector3(...X(THUMB.dir[j])));
    bone(T(TH[j]).multiply(new THREE.Matrix4().makeRotationFromQuaternion(q)));
  }
  const sk = new THREE.Skeleton(bones, inv);
  mesh.bind(sk, new THREE.Matrix4());
  return {mesh, bones, side, skeleton: sk};
}
