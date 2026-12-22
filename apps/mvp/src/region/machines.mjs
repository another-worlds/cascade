// What stands in the halls, vaults and quarries of the district: the pump, the
// furnaces and the casting line, presses, robots, belts, ovens, tanks, cranes,
// the ice wall and the rocks, beds with plants under glass. They are bodies:
// desks, lids, moulds and arms that somebody works with are drawn by the part
// that moves them; where a part needs my stand-in out of the way it hides
// built.look.parts[name].
import * as THREE from 'three';
import {register, PAT, GOOD, YARD_Y, cuts, lerp, clamp, rng, mix, hash, hexOf, runs} from './pieces.mjs';
import {turned, shade, mover, many} from './parts.mjs';

const RAD = Math.PI / 180, HOT = 0xffa24a;
const smooth = (x) => { const c = clamp(x); return c * c * (3 - 2 * c); };
/** There and back in T seconds with a rest at both ends: 0…1. */
const shuttle = (t, T, rest = 0.2) => { const u = (t / T) % 1, k = u < 0.5 ? u * 2 : 2 - u * 2; return smooth((k - rest / 2) / (1 - rest)); };

// ---------- rough bodies ----------

const vn = (x, y, z) => {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), f = [x - i, y - j, z - k].map((t) => t * t * (3 - 2 * t));
  const h = (a, b, c) => { const s = Math.sin((i + a) * 127.1 + (j + b) * 311.7 + (k + c) * 74.7) * 43758.5453; return s - Math.floor(s); };
  const L = (a, b, t) => a + (b - a) * t;
  return L(L(L(h(0, 0, 0), h(1, 0, 0), f[0]), L(h(0, 1, 0), h(1, 1, 0), f[0]), f[1]), L(L(h(0, 0, 1), h(1, 0, 1), f[0]), L(h(0, 1, 1), h(1, 1, 1), f[0]), f[1]), f[2]);
};
/** Rock or ice: a box whose faces are pushed in by noise and whose edges are worn. `keep(p)` 0…1 holds a face where it is, `paint(p, n)` colours a corner. */
export function rocky(K, min, max, {step = 1.3, amp = 0.8, wear = 1.2, scale = 3.2, seed = 1, faces = 'NSEWT', keep = null, paint = null} = {}) {
  const c = min.map((v, i) => (v + max[i]) / 2), H = min.map((v, i) => (max[i] - v) / 2), buf = K.buf(), P = K.paint;
  c[1] = min[1]; H[1] = max[1] - min[1];
  const push = (p) => {
    const q = p.map((v, i) => (v - c[i]) / H[i]), g = q.map((v) => Math.sign(v) * Math.abs(v) ** 7), l = Math.hypot(...g) || 1;
    const edge = Math.max(0, q.reduce((s, v) => s + Math.abs(v) ** 14, 0) - 1), s = [p[0] / scale + seed * 7.1, p[1] / scale, p[2] / scale];
    let a = amp * (0.65 * vn(...s) + 0.35 * vn(s[0] * 2.7, s[1] * 2.7, s[2] * 2.7)) + wear * edge;
    if (keep) a *= keep(p);
    const low = p[1] - min[1] < 0.01 ? 0 : 1; // the foot stays on the ground
    return [p[0] - g[0] / l * a, p[1] - g[1] / l * a * low, p[2] - g[2] / l * a];
  };
  for (const f of faces) {
    const [ax, s] = {N: [2, -1], S: [2, 1], W: [0, -1], E: [0, 1], T: [1, 1]}[f], u = ax === 0 ? 2 : 0, v = ax === 1 ? 2 : 1;
    const us = cuts(min[u], max[u], step), vs = cuts(min[v], max[v], step), G = [];
    for (const b of vs) for (const a of us) { const p = [0, 0, 0]; p[ax] = s > 0 ? max[ax] : min[ax]; p[u] = a; p[v] = b; G.push(push(p)); }
    const n = us.length, ids = [], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
    for (let j = 0; j < vs.length; j++) for (let i = 0; i < n; i++) {
      const at = (x, y) => G[clamp(y, 0, vs.length - 1) * n + clamp(x, 0, n - 1)], d = sub(at(i + 1, j), at(i - 1, j)), e = sub(at(i, j + 1), at(i, j - 1));
      let m = [d[1] * e[2] - d[2] * e[1], d[2] * e[0] - d[0] * e[2], d[0] * e[1] - d[1] * e[0]]; const l = Math.hypot(...m) || 1; m = m.map((q) => q / l);
      if (m[ax] * s < 0) m = m.map((q) => -q);
      const p = at(i, j); if (paint) K.paint = {...P, ...paint(p, m)};
      ids.push(K.v(buf, ...p, ...m, us[i], vs[j]));
    }
    for (let j = 0; j + 1 < vs.length; j++) for (let i = 0; i + 1 < n; i++) {
      const a = ids[j * n + i], b = ids[j * n + i + 1], d = ids[(j + 1) * n + i + 1], e = ids[(j + 1) * n + i];
      const flip = ax === 0 ? s < 0 : ax === 1 ? s > 0 : s < 0;
      // Which way round the corners go depends on the axis: u × v is +y on x… see the signs.
      if (ax === 0 ? !flip : flip) { K.tri(buf, a, d, b); K.tri(buf, a, e, d); } else { K.tri(buf, a, b, d); K.tri(buf, a, d, e); }
    }
  }
  K.paint = P;
}
/** 0 near a spot of the kind `face` that looks along `n`, 1 far from it: the wall stays where it is mined. */
const nearFace = (B) => { const f = (B.P.spots ?? []).filter((s) => s.kind === 'face'); return (p) => { let k = 1; for (const s of f) { const d = Math.hypot((p[0] - s.pos[0]) * (1 - Math.abs(s.normal[0]) * 0.6), (p[1] - s.pos[1]) * 0.8, (p[2] - s.pos[2]) * (1 - Math.abs(s.normal[2]) * 0.6)); k = Math.min(k, clamp((d - 1.1) / 1.6)); } return k; }; };

// ---------- marks on the slab (the slab itself is painted by roads.mjs) ----------

/** A painted line [x, z] → [x, z]. */
export function line(B, a, b, w = 0.15, c = 0xe8e8e4, y = YARD_Y + 0.004) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, n = [-(b[1] - a[1]) / L * w / 2, (b[0] - a[0]) / L * w / 2];
  B.K.set({c, r: 0.8, g: B.K.inside ? 0 : 0.07}).quad([[a[0] + n[0], y, a[1] + n[1]], [b[0] + n[0], y, b[1] + n[1]], [b[0] - n[0], y, b[1] - n[1]], [a[0] - n[0], y, a[1] - n[1]]], [0, 1, 0]);
}
/** An arrow on the ground, `l` metres long, along the unit vector f. */
function arrow(B, x, z, f, l = 3.6, c = 0xd9d9d4) {
  const at = (u, v) => [x - f[1] * u + f[0] * v, YARD_Y + 0.004, z + f[0] * u + f[1] * v], a = at(0, -l / 2), b = at(0, l / 2 - 1.05);
  line(B, [a[0], a[2]], [b[0], b[2]], 0.2, c); B.K.quad([at(0, l / 2), at(0.62, l / 2 - 1.35), at(0, l / 2 - 1.05), at(-0.62, l / 2 - 1.35)], [0, 1, 0]);
}
/** The bays of trucks on the ground: their lines, numbers, the way in and out; the parks. */
export function marks(B) {
  const {K, T, P} = B, done = [], arrows = [];
  K.out('out');
  // Arrows on the ways first, the dashes keep off them.
  for (const s of P.spots ?? []) if (s.kind === 'dock') for (const way of [s.path, s.out]) for (let i = 0, L = 0; i + 1 < (way?.length ?? 0); i++) {
    const p = way[i], q = way[i + 1], l = Math.hypot(q[0] - p[0], q[1] - p[1]); L += l; if (l < 2.4 || L < 9) continue;
    const m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], f = [(q[0] - p[0]) / l, (q[1] - p[1]) / l];
    if (Math.hypot(m[0] - s.pos[0], m[1] - s.pos[2]) < 16 || arrows.some((a) => Math.hypot(a[0] - m[0], a[1] - m[1]) < (a[2] * f[0] + a[3] * f[1] > 0.5 ? 24 : 5))) continue;
    arrows.push([...m, ...f]); arrow(B, ...m, f); for (const k of [-1.2, 0, 1.2]) done.push([m[0] + f[0] * k, m[1] + f[1] * k]);
  }
  const free = (p) => { if (done.some((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) < 1.6)) return false; done.push(p); return true; };
  for (const s of P.spots ?? []) {
    const a = (s.yaw ?? 0) * RAD, f = [-Math.sin(a), -Math.cos(a)], r = [-f[1], f[0]], at = (u, v) => [s.pos[0] + r[0] * u + f[0] * v, s.pos[2] + r[1] * u + f[1] * v];
    if (s.kind === 'dock') {
      for (const q of [-2.15, 2.15]) line(B, at(q, -7.5), at(q, 7), 0.16, 0xf2c230);
      line(B, at(-2.1, 5.6), at(2.1, 5.6), 0.32);
      const p = at(0, -9.6); K.word(s.id.replace(/\D+/g, ''), {pos: [p[0], YARD_Y + 0.004, p[1]], facing: 'T', yaw: s.yaw ?? 0, h: 3.0, color: '#f2c230', px: 128});
      for (const way of [s.path, s.out]) for (let i = 0, L = 0; i + 1 < (way?.length ?? 0); i++) {
        const p = way[i], q = way[i + 1], l = Math.hypot(q[0] - p[0], q[1] - p[1]); L += l;
        const m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; if (Math.hypot(m[0] - s.pos[0], m[1] - s.pos[2]) < 11 || l < 1) continue;
        if (free(m)) { const k = Math.min(0.5, 1.1 / l); line(B, [m[0] - (q[0] - p[0]) * k, m[1] - (q[1] - p[1]) * k], [m[0] + (q[0] - p[0]) * k, m[1] + (q[1] - p[1]) * k], 0.14, 0xd9d9d4); }
      }
    }
    if (s.kind === 'park') { const p = at(0, 0); K.word('P', {pos: [p[0], YARD_Y + 0.004, p[1]], facing: 'T', yaw: s.yaw ?? 0, h: 2.4, color: '#dfe3e6', px: 128}); }
  }
}

// ---------- belts ----------

const DIR = {N: [0, -1], S: [0, 1], E: [1, 0], W: [-1, 0]};
/** A belt's frame, legs and running surface: u runs along the way it moves. */
export function belt(B, s, {bed = PAT.belt, top = 0x24282c} = {}) {
  const {K, T} = B, d = DIR[s.dir ?? 'E'], along = d[0] ? 0 : 2, x = 2 - along, sg = d[0] || d[1], a0 = s.min[along], a1 = s.max[along], c0 = s.min[x], c1 = s.max[x], y0 = s.min[1], y = s.max[1], L = a1 - a0;
  const bx = (p, q0, v0, r, q1, v1, o) => { const A = [0, q0, 0], E = [0, q1, 0]; A[along] = p; E[along] = r; A[x] = v0; E[x] = v1; K.box(A, E, {faces: 'NSEWTB', step: 3, ...o}); };
  K.set({c: T.shell2, r: 0.45, m: 0.35}); for (const [v0, v1] of [[c0, c0 + 0.09], [c1 - 0.09, c1]]) bx(a0, y - 0.2, v0, a1, y, v1, {bevel: 0.015});
  K.set({c: T.accent, r: 0.45}); for (const [v0, v1] of [[c0 - 0.004, c0], [c1, c1 + 0.004]]) bx(a0 + 0.1, y - 0.1, v0, a1 - 0.1, y - 0.06, v1);
  K.set({c: top, r: 0.75, p: bed}); const n = Math.max(1, Math.round(L / 3)), yb = y - 0.035;
  for (let i = 0; i < n; i++) { const p = lerp(a0, a1, i / n), q = lerp(a0, a1, (i + 1) / n), at = (u, v) => { const o = [0, yb, 0]; o[along] = u; o[x] = v; return o; }; K.quad([at(p, c0 + 0.09), at(q, c0 + 0.09), at(q, c1 - 0.09), at(p, c1 - 0.09)], [0, 1, 0], [[p * sg, 0], [q * sg, 0], [q * sg, c1 - c0], [p * sg, c1 - c0]]); }
  K.set({c: T.trim, r: 0.6, m: 0.3}); bx(a0 + 0.15, y - 0.34, c0 + 0.14, a1 - 0.15, y - 0.12, c1 - 0.14);
  const m = Math.max(1, Math.round(L / 2.6)); for (let i = 0; i <= m; i++) { const u = lerp(a0 + 0.35, a1 - 0.35, i / m); for (const v of [c0 + 0.05, c1 - 0.05]) bx(u - 0.045, y0, v - 0.045, u + 0.045, y - 0.18, v + 0.045, {step: 0}); bx(u - 0.025, y0 + 0.18, c0 + 0.08, u + 0.025, y0 + 0.23, c1 - 0.08, {step: 0}); }
  K.set({c: T.steel, r: 0.3, m: 0.8}); for (const u of [a0 + 0.02, a1 - 0.02]) { const A = [0, y - 0.1, 0], E = [0, y - 0.1, 0]; A[along] = E[along] = u; A[x] = c0 + 0.1; E[x] = c1 - 0.1; K.cyl(A, E, 0.07, 0.07, 12); }
  shade(B, s, 0.5, 0.4);
  if (s.mark) {
    // The letter of the way out over its end.
    const u = sg > 0 ? a1 - 0.3 : a0 + 0.3, p = [0, 0, 0]; p[along] = u; p[x] = c1 + 0.25;
    K.set({c: T.trim, r: 0.5, m: 0.4}).box([p[0] - 0.05, y0, p[2] - 0.05], [p[0] + 0.05, 3.1, p[2] + 0.05]); const q = p.slice(); q[x] = (c0 + c1) / 2; const f = [-d[0], 0, -d[1]], h = 0.5;
    const A = [q[0] - (along === 0 ? 0.05 : h), 2.35, q[2] - (along === 0 ? h : 0.05)], E = [q[0] + (along === 0 ? 0.05 : h), 3.35, q[2] + (along === 0 ? h : 0.05)]; A[x] = Math.min(A[x], p[x]) ; E[x] = Math.max(E[x], p[x]);
    K.set({c: T.trim, r: 0.45, m: 0.3}).box(A, E, {bevel: 0.03, faces: 'NSEWTB'}); for (const g of [f, f.map((v) => -v)]) K.word(s.mark, {pos: [q[0] + g[0] * 0.055, 2.85, q[2] + g[2] * 0.055], facing: g, h: 1.0, color: '#ffd23c', glow: 1.3, px: 128});
  }
}
/** Things that ride on a belt: `gap` metres apart at the belt's own speed. */
function ride(B, s, name, gap, fn, {v = 0.55, lit = 0.42, tint = null} = {}) {
  const d = DIR[s.dir ?? 'E'], along = d[0] ? 0 : 2, x = 2 - along, L = s.max[along] - s.min[along] - 0.6, n = Math.max(1, Math.floor(L / gap)), sg = d[0] || d[1];
  const m = many(B, name, n, fn, {lit, inside: true}), M = new THREE.Matrix4(), c = (s.min[x] + s.max[x]) / 2, y = s.max[1] - 0.035, col = new THREE.Color();
  m.userData.noCast = true; m.name = `${B.id}:in:${name}`;
  let t = 0;
  B.K.moving.push((dt) => {
    if (!m.visible || B.near > 60) return; t += dt * v;
    for (let i = 0; i < n; i++) { const u = (i * gap + t) % (n * gap), p = [0, y, 0]; p[along] = sg > 0 ? s.min[along] + 0.3 + u : s.max[along] - 0.3 - u; p[x] = c; M.makeRotationY(d[0] ? 0 : Math.PI / 2); M.setPosition(p[0], p[1], p[2]); m.setMatrixAt(i, M); if (tint) { tint(u / (n * gap), col, i); m.setColorAt(i, col); } }
    m.instanceMatrix.needsUpdate = true; if (tint) m.instanceColor.needsUpdate = true;
  });
  return m;
}

// ---------- plants ----------

const leaf = (k, x, y, z, a, len, w, rise, droop, c) => {
  const f = [Math.cos(a), Math.sin(a)], r = [-f[1], f[0]], m = [x + f[0] * len * 0.55, y + rise, z + f[1] * len * 0.55], e = [x + f[0] * len, y + rise - droop, z + f[1] * len], h = w / 2;
  k.set({c, r: 0.65}); const n0 = [-f[0] * rise, len * 0.55, -f[1] * rise], n1 = [f[0] * droop, len * 0.45, f[1] * droop], N = (v) => { const l = Math.hypot(...v) || 1; return v.map((q) => q / l); };
  k.quad([[x + r[0] * h * 0.25, y, z + r[1] * h * 0.25], [m[0] + r[0] * h, m[1], m[2] + r[1] * h], [m[0] - r[0] * h, m[1], m[2] - r[1] * h], [x - r[0] * h * 0.25, y, z - r[1] * h * 0.25]], N(n0), null, {kind: 'two'});
  k.quad([[m[0] + r[0] * h, m[1], m[2] + r[1] * h], [e[0] + r[0] * h * 0.2, e[1], e[2] + r[1] * h * 0.2], [e[0] - r[0] * h * 0.2, e[1], e[2] - r[1] * h * 0.2], [m[0] - r[0] * h, m[1], m[2] - r[1] * h]], N(n1), null, {kind: 'two'});
};
const CROPS = {
  lettuce: {gap: 0.4, make(k) { for (let i = 0; i < 13; i++) leaf(k, 0, 0.01, 0, i * 2.4, i < 7 ? 0.2 : 0.12, 0.17, i < 7 ? 0.09 : 0.16, i < 7 ? 0.03 : -0.02, i % 3 ? 0x7fb53a : 0x9ccc4e); }},
  herbs: {gap: 0.36, make(k) { for (let i = 0; i < 18; i++) leaf(k, hash(i, 1) * 0.12 - 0.06, 0.02 + hash(i, 2) * 0.16, hash(i, 3) * 0.12 - 0.06, i * 2.4, 0.13, 0.08, 0.07, 0.02, i % 2 ? 0x4d8f3f : 0x6aa653); }},
  potato: {gap: 0.46, make(k) { for (let i = 0; i < 20; i++) leaf(k, 0, 0.02 + (i % 5) * 0.07, 0, i * 2.4, 0.27, 0.13, 0.13, 0.05, i % 3 ? 0x3f7a35 : 0x5a9646); }},
  tomato: {gap: 0.62, make(k) { k.set({c: 0x5d7f3a, r: 0.8}).cyl([0, 0, 0], [0, 1.15, 0], 0.012, 0.008, 5, {kind: 'two'}); for (let i = 0; i < 22; i++) leaf(k, 0, 0.12 + i * 0.045, 0, i * 2.4, 0.3 - i * 0.006, 0.13, 0.06, 0.1, i % 3 ? 0x3d7d34 : 0x58983f); for (let i = 0; i < 8; i++) { const a = i * 2.4 + 0.6; k.set({c: i % 4 ? 0xd8341f : 0xe08a2a, r: 0.35}).ball([Math.cos(a) * 0.1, 0.3 + i * 0.085, Math.sin(a) * 0.1], 0.038, 8, 6, {kind: 'two'}); } }},
  beans: {gap: 0.6, make(k) { k.set({c: 0x8f7a4e, r: 0.8}).cyl([0, 0, 0], [0, 1.4, 0], 0.01, 0.01, 4, {kind: 'two'}); for (let i = 0; i < 26; i++) leaf(k, 0, 0.08 + i * 0.05, 0, i * 2.4, 0.2, 0.15, 0.03, 0.07, i % 3 ? 0x4f8f3a : 0x74ad4c); }},
  wheat: {gap: 0.24, make(k) { for (let i = 0; i < 9; i++) { const a = i * 2.4, x = Math.cos(a) * 0.09 * hash(i, 1), z = Math.sin(a) * 0.09 * hash(i, 4), h = 0.62 + hash(i, 2) * 0.18, dx = Math.cos(a) * 0.05, dz = Math.sin(a) * 0.05, r = [-Math.sin(a) * 0.006, Math.cos(a) * 0.006], w = 3.2; k.set({c: 0xa9a14a, r: 0.7}); k.quad([[x - r[0], 0, z - r[1]], [x + r[0], 0, z + r[1]], [x + dx + r[0], h, z + dz + r[1]], [x + dx - r[0], h, z + dz - r[1]]], [Math.cos(a), 0.2, Math.sin(a)], null, {kind: 'two'}); k.set({c: 0xe0bd57, r: 0.6}); k.quad([[x + dx - r[0] * w, h - 0.02, z + dz - r[1] * w], [x + dx + r[0] * w, h - 0.02, z + dz + r[1] * w], [x + dx * 1.5 + r[0] * w * 0.4, h + 0.12, z + dz * 1.5 + r[1] * w * 0.4], [x + dx * 1.5 - r[0] * w * 0.4, h + 0.12, z + dz * 1.5 - r[1] * w * 0.4]], [Math.cos(a), 0.3, Math.sin(a)], null, {kind: 'two'}); if (i % 3 === 0) leaf(k, x, h * 0.3, z, a + 1, 0.2, 0.02, 0.1, 0.05, 0x8f9a42); } }},
  seedling: {gap: 0.17, make(k) { for (let i = 0; i < 5; i++) leaf(k, 0, 0.03 + i * 0.012, 0, i * 2.4, 0.06, 0.04, 0.03, 0, 0x7cc04a); }},
};
/** All the plants of a place, one mesh a crop. */
function sow(B) {
  const beds = B.beds; if (!beds) return;
  for (const [crop, list] of Object.entries(beds)) {
    const C = CROPS[crop], at = [];
    for (const s of list) {
      const w = s.max[0] - s.min[0] - 0.2, d = s.max[2] - s.min[2] - 0.2, nx = Math.max(1, Math.floor(w / C.gap)), nz = Math.max(1, Math.floor(d / C.gap)), y = s.max[1] - 0.05;
      for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) at.push([s.min[0] + 0.1 + (i + 0.5) * w / nx + (hash(i, j) - 0.5) * 0.1, y, s.min[2] + 0.1 + (j + 0.5) * d / nz + (hash(j, i + 9) - 0.5) * 0.1]);
    }
    const m = many(B, `plants_${crop}`, at.length, (k) => C.make(k), {lit: (x, y, z, nx, ny, nz, o) => { const v = 0.5 * (0.45 + 0.55 * Math.min(1, y / 0.35 + 0.25)) * (0.75 + 0.25 * Math.abs(ny)); o[0] = v * 1.05; o[1] = v; o[2] = v * 0.95; o[3] = 0.6; }, inside: true});
    m.userData.noCast = true;
    const M = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3(), s = new THREE.Vector3(), c = new THREE.Color();
    at.forEach((p, i) => { const k = 0.8 + hash(i, 3) * 0.4; M.compose(v.set(...p), q.setFromAxisAngle(up, hash(i, 5) * 6.28), s.set(k, k * (0.9 + hash(i, 7) * 0.2), k)); m.setMatrixAt(i, M); const g = 0.8 + hash(i, 11) * 0.35; m.setColorAt(i, c.setRGB(g, g * (0.96 + hash(i, 13) * 0.08), g)); });
    m.instanceMatrix.needsUpdate = true;
    B.updates.push(() => { m.visible = B.near < 130; });
  }
}

// ---------- the styles ----------

const styles = {
  belt(B, s) {
    belt(B, s);
    const T = B.T;
    if (s.load === 'modules') ride(B, s, `load_${s.id}`, 3.1, (k) => { k.set({c: T.trim, r: 0.5, m: 0.4}).box([-0.55, 0, -0.5], [0.55, 0.06, 0.5], {bevel: 0.01}); k.set({c: 0x7a5fb0, r: 0.4, m: 0.2}).box([-0.36, 0.06, -0.3], [0.36, 0.5, 0.3], {bevel: 0.04}); k.set({c: T.shell, r: 0.4, m: 0.3}).box([-0.28, 0.5, -0.2], [0.28, 0.58, 0.2], {bevel: 0.02}); k.set({c: 0x7ce0ff, g: 1.2}).box([-0.3, 0.3, 0.3], [0.3, 0.33, 0.306], {faces: 'NSEWTB'}); k.set({c: T.steel, r: 0.3, m: 0.8}).cyl([-0.36, 0.28, 0], [-0.46, 0.28, 0], 0.12, 0.12, 14); });
    if (s.load === 'cells') ride(B, s, `load_${s.id}`, 1.5, (k) => { k.set({c: T.trim, r: 0.5, m: 0.4}).box([-0.5, 0, -0.42], [0.5, 0.05, 0.42], {bevel: 0.01}); for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) { const x = -0.36 + i * 0.24, z = -0.26 + j * 0.26; k.set({c: 0x4fae6a, r: 0.4, m: 0.2}).cyl([x, 0.05, z], [x, 0.3, z], 0.09, 0.09, 10); k.set({c: 0xd8dde2, r: 0.3, m: 0.8}).cyl([x, 0.3, z], [x, 0.34, z], 0.04, 0.04, 8); } });
    if (s.load === 'food') ride(B, s, `load_${s.id}`, 1.25, (k) => { k.set({c: 0xc9a86a, r: 0.7}).box([-0.35, 0, -0.3], [0.35, 0.26, 0.3], {bevel: 0.015}); k.set({c: 0x6fae3f, r: 0.7, p: PAT.gravel}).box([-0.31, 0.26, -0.26], [0.31, 0.31, 0.26], {bevel: 0.04}); });
  },
  turntable(B, s, K) {
    const T = B.T, x = (s.min[0] + s.max[0]) / 2, z = (s.min[2] + s.max[2]) / 2, y = s.max[1], r = (s.max[0] - s.min[0]) / 2;
    K.set({c: T.shell2, r: 0.45, m: 0.3}).box([s.min[0], s.min[1], s.min[2]], [s.max[0], y - 0.12, s.max[2]], {bevel: 0.05}); K.set({c: T.accent, r: 0.45}).box([s.min[0] - 0.01, y - 0.26, s.min[2] - 0.01], [s.max[0] + 0.01, y - 0.2, s.max[2] + 0.01]);
    K.set({c: T.trim, r: 0.5, m: 0.4}).cyl([x, y - 0.12, z], [x, y - 0.045, z], r * 0.96, r * 0.94, 40); K.set({c: T.accent, g: 1.2}).cyl([x, y - 0.06, z], [x, y - 0.05, z], r * 0.965, r * 0.965, 40, {caps: ''});
    K.set({c: 0x2a2f34, r: 0.6, m: 0.3, p: PAT.grate}).cyl([x, y - 0.045, z], [x, y - 0.04, z], r * 0.86, r * 0.86, 40);
    shade(B, s, 0.5, 0.5);
  },
  casting(B, s, K) {
    const T = B.T; belt(B, s, {top: 0x1c1e20, bed: PAT.ribh});
    const m = {v: 0.32, lit: 0.3};
    ride(B, s, 'moulds', 2.0, (k) => { k.set({c: 0x3b3f44, r: 0.7, m: 0.4}); k.box([-0.8, 0.02, -0.75], [0.8, 0.12, 0.75], {bevel: 0.02}); for (const [a, b] of [[[-0.8, -0.75], [0.8, -0.62]], [[-0.8, 0.62], [0.8, 0.75]], [[-0.8, -0.62], [-0.68, 0.62]], [[0.68, -0.62], [0.8, 0.62]], [[-0.06, -0.62], [0.06, 0.62]]]) k.box([a[0], 0.12, a[1]], [b[0], 0.4, b[1]], {bevel: 0.02}); }, m);
    // The metal in them cools on its way east.
    ride(B, s, 'moulds_melt', 2.0, (k) => { k.set({c: 0xffffff, g: 2.4, p: PAT.hot}); for (const q of [-1, 1]) k.box([q * 0.37 - 0.3, 0.3, -0.61], [q * 0.37 + 0.3, 0.385, 0.61], {faces: 'T'}); }, {...m, tint(u, c) { const h = u < 0.12 ? 0 : 1 - clamp((u - 0.12) / 0.86); c.setRGB(0.035 + 1.3 * smooth(h * 1.7), 0.032 + 0.62 * h ** 2.3, 0.036 + 0.16 * h ** 4); }});
    void T; void K;
  },
  plinth(B, s, K) {
    const T = B.T, y = s.max[1], h = y - s.min[1];
    K.set({c: 0x6f757a, r: 0.85, p: PAT.pave, q: 1}).box(s.min, s.max, {bevel: Math.min(0.06, h * 0.3), step: 2}); K.set({c: T.second, r: 0.6, p: PAT.hazard});
    const w = 0.14, [x0, , z0] = s.min, [x1, , z1] = s.max; for (const [a, b] of [[[x0 + 0.08, z0 + 0.08], [x1 - 0.08, z0 + 0.08 + w]], [[x0 + 0.08, z1 - 0.08 - w], [x1 - 0.08, z1 - 0.08]], [[x0 + 0.08, z0 + 0.08 + w], [x0 + 0.08 + w, z1 - 0.08 - w]], [[x1 - 0.08 - w, z0 + 0.08 + w], [x1 - 0.08, z1 - 0.08 - w]]]) K.grid('y', 1, y + 0.003, [a[0], b[0]], [a[1], b[1]]);
    shade(B, s, 0.6, 0.45);
  },
  // ----- the waterworks
  pump(B, s, K) {
    // The service block has real openings where the hatches are; over it the drum of the pump.
    const T = B.T, [x0, y0, z0] = s.min, [x1, y1, z1] = s.max, H = (B.P.spots ?? []).filter((q) => q.kind === 'hatch'), top = 2.45, zc = (z0 + z1) / 2, L = this?.light;
    const face = (sg, z) => {
      const holes = H.filter((q) => q.normal[2] === sg).map((q) => ({u0: q.pos[0] - q.size[0] / 2, u1: q.pos[0] + q.size[0] / 2, v0: q.pos[1] - q.size[1] / 2, v1: q.pos[1] + q.size[1] / 2}));
      K.set({c: T.shell, r: 0.42, m: 0.18, p: PAT.panel, q: 0}).grid('z', sg, z, cuts(x0, x1, 1.6, holes.flatMap((h) => [h.u0, h.u1])), cuts(y0, top, 1, holes.flatMap((h) => [h.v0, h.v1])), {u0: x0, v0: y0, skip: (u, v) => holes.some((h) => u > h.u0 && u < h.u1 && v > h.v0 && v < h.v1)});
      for (const h of holes) {
        const d = 0.55, zi = z - sg * d;
        K.set({c: 0x2f363c, r: 0.6, m: 0.3}); K.grid('z', sg, zi, [h.u0, h.u1], [h.v0, h.v1]); K.grid('x', 1, h.u0, [Math.min(z, zi), Math.max(z, zi)], [h.v0, h.v1]); K.grid('x', -1, h.u1, [Math.min(z, zi), Math.max(z, zi)], [h.v0, h.v1]); K.grid('y', 1, h.v0, [h.u0, h.u1], [Math.min(z, zi), Math.max(z, zi)]); K.grid('y', -1, h.v1, [h.u0, h.u1], [Math.min(z, zi), Math.max(z, zi)]);
        K.set({c: 0xfff0d0, g: 1.8}).box([h.u0 + 0.12, h.v1 - 0.03, zi + sg * 0.12], [h.u1 - 0.12, h.v1 - 0.005, zi + sg * 0.2], {faces: 'NSEWB'});
        K.set({c: T.accent, r: 0.45, m: 0.2}); for (const [a, b, c, e] of [[h.u0 - 0.09, h.v0 - 0.09, h.u1 + 0.09, h.v0], [h.u0 - 0.09, h.v1, h.u1 + 0.09, h.v1 + 0.09], [h.u0 - 0.09, h.v0, h.u0, h.v1], [h.u1, h.v0, h.u1 + 0.09, h.v1]]) K.box([a, b, z], [c, e, z + sg * 0.04], {bevel: 0.012, faces: 'NSEWTB'});
      }
    };
    face(1, z1); face(-1, z0);
    K.set({c: T.shell, r: 0.42, m: 0.18, p: PAT.panel, q: 0}).box([x0, y0, z0], [x1, top, z1], {faces: 'EW'}); K.set({c: T.shell2, r: 0.5, m: 0.25}).box([x0 - 0.06, top - 0.02, z0 - 0.06], [x1 + 0.06, top + 0.16, z1 + 0.06], {bevel: 0.05, faces: 'NSEWTB', step: 2}); K.set({c: T.accent, r: 0.45}).box([x0 - 0.015, top - 0.42, z0 - 0.015], [x1 + 0.015, top - 0.32, z1 + 0.015]);
    const r = 1.75, y = top + 0.16 + r * 0.72; K.set({c: T.accent2 ?? 0x2f7f9c, r: 0.35, m: 0.35}).cyl([x0 + 0.5, y, zc], [x1 - 0.4, y, zc], r, r, 40, {rings: 5});
    K.set({c: T.steel, r: 0.32, m: 0.75}); for (const x of [x0 + 0.5, lerp(x0, x1, 0.36), lerp(x0, x1, 0.66), x1 - 0.55]) { K.cyl([x, y, zc], [x + 0.18, y, zc], r + 0.16, r + 0.16, 40); for (let i = 0; i < 18; i++) { const a = i / 18 * 6.283; K.cyl([x - 0.03, y + Math.cos(a) * (r + 0.08), zc + Math.sin(a) * (r + 0.08)], [x + 0.21, y + Math.cos(a) * (r + 0.08), zc + Math.sin(a) * (r + 0.08)], 0.045, 0.045, 6); } }
    K.ball([x0 + 0.5, y, zc], r * 0.98, 32, 14); K.set({c: T.trim, r: 0.5, m: 0.4}); for (const x of [lerp(x0, x1, 0.2), lerp(x0, x1, 0.82)]) K.box([x - 0.35, top, zc - 1.6], [x + 0.35, y - 0.9, zc + 1.6], {bevel: 0.06, faces: 'NSEWT'});
    // The ways in and out of the drum.
    K.set({c: T.steel, r: 0.35, m: 0.7}); K.tube([[lerp(x0, x1, 0.5), y + r * 0.8, zc], [lerp(x0, x1, 0.5), 8.4, zc], [lerp(x0, x1, 0.5), 8.4, zc + 5], [-22.7, 8.4, zc + 5]], 0.42, 18, {joint: 3});
    K.set({c: T.second, r: 0.45, m: 0.2}); const v = [lerp(x0, x1, 0.5), 6.6, zc]; K.cyl([v[0], v[1], v[2] + 0.4], [v[0], v[1], v[2] + 0.75], 0.07, 0.07, 10); wheel(K, [v[0], v[1], v[2] + 0.75], [0, 0, 1], 0.42);
    void L; void y1;
    K.set({c: T.trim, r: 0.45, m: 0.3}).box([x0 + 0.1, y0 + 0.75, z1], [x0 + 0.95, y0 + 1.45, z1 + 0.03], {bevel: 0.01, faces: 'NSEWTB'}); K.word('1', {pos: [x0 + 0.52, y0 + 1.1, z1 + 0.03], facing: 'S', h: 0.6, color: '#ffffff', glow: 0.8, px: 128}); for (const q of [-1, 1]) K.word('ЛЕДНИК', {pos: [lerp(x0, x1, 0.52), y, zc + q * (r + 0.01)], facing: [0, 0, q], h: 0.62, w: (x1 - x0) * 0.2, color: '#ffffff', glow: 0.5, px: 128});
    shade(B, {...s, min: [x0, 0, z0]}, 0.5, 0.5);
  },
  motor(B, s, K) {
    const T = B.T, [x0, y0, z0] = s.min, [x1, y1, z1] = s.max, zc = (z0 + z1) / 2, r = (z1 - z0) * 0.36, y = y0 + 0.5 + r;
    K.set({c: T.shell2, r: 0.5, m: 0.3}).box([x0 + 0.2, y0, z0 + 0.4], [x1 - 0.1, y0 + 0.5, z1 - 0.4], {bevel: 0.05}); K.set({c: T.accent, r: 0.4, m: 0.3}).cyl([x0 + 0.7, y, zc], [x1 - 0.5, y, zc], r, r, 32, {rings: 2});
    K.set({c: T.steel, r: 0.4, m: 0.6}); for (let i = 0; i < 28; i++) { const a = i / 28 * 6.283; K.slab([(x0 + x1) / 2 + 0.1, y + Math.cos(a) * (r + 0.07), zc + Math.sin(a) * (r + 0.07)], [x1 - x0 - 1.4, 0.16, 0.03], {roll: 0, pitch: a}); }
    // The cowl of the fan: rings and spokes over the dark, a hub in the middle.
    K.set({c: T.shell2, r: 0.42, m: 0.4}).cyl([x1 - 0.5, y, zc], [x1 - 0.12, y, zc], r * 1.02, r * 0.94, 32, {caps: ''}); K.set({c: 0x0d1013, r: 0.9}).cyl([x1 - 0.32, y, zc], [x1 - 0.3, y, zc], r * 0.96, r * 0.96, 32); K.set({c: T.steel, r: 0.35, m: 0.7}); for (const k of [0.94, 0.76, 0.58, 0.4]) for (let i = 0; i < 28; i++) { const a = i / 28 * 6.2832, b = (i + 1) / 28 * 6.2832; K.cyl([x1 - 0.14, y + Math.cos(a) * r * k, zc + Math.sin(a) * r * k], [x1 - 0.14, y + Math.cos(b) * r * k, zc + Math.sin(b) * r * k], 0.022, 0.022, 5, {caps: ''}); } for (let i = 0; i < 8; i++) { const a = i / 8 * 6.2832; K.cyl([x1 - 0.15, y, zc], [x1 - 0.15, y + Math.cos(a) * r * 0.95, zc + Math.sin(a) * r * 0.95], 0.03, 0.03, 6, {caps: ''}); } K.set({c: T.accent, r: 0.4, m: 0.3}).cyl([x1 - 0.2, y, zc], [x1 - 0.06, y, zc], r * 0.26, r * 0.22, 24); K.set({c: T.trim, r: 0.5, m: 0.4});
     K.cyl([x0, y, zc], [x0 + 0.7, y, zc], 0.5, 0.5, 20); K.box([lerp(x0, x1, 0.4), y + r, zc - 0.4], [lerp(x0, x1, 0.75), y + r + 0.45, zc + 0.4], {bevel: 0.04});
  },
  crusher(B, s, K) {
    const T = B.T, [x0, y0, z0] = s.min, [x1, y1, z1] = s.max, m = lerp(y0, y1, 0.5);
    K.set({c: T.shell2, r: 0.5, m: 0.3, p: PAT.panel, q: 1}).box([x0 + 0.3, y0, z0 + 0.2], [x1 - 0.3, m, z1 - 0.1], {bevel: 0.06}); K.set({c: T.second, r: 0.5, p: PAT.hazard}).box([x0 + 0.28, m - 0.22, z0 + 0.18], [x1 - 0.28, m - 0.08, z1 - 0.08]);
    // The mouth: four leaning plates.
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, hx = (x1 - x0) / 2, hz = (z1 - z0) / 2; K.set({c: T.accent2 ?? 0x2f7f9c, r: 0.4, m: 0.3});
    const P = (k, y) => [[cx - hx * k, y, cz - hz * k], [cx + hx * k, y, cz - hz * k], [cx + hx * k, y, cz + hz * k], [cx - hx * k, y, cz + hz * k]], a = P(0.55, m), b = P(1, y1);
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4, n = [[0, -0.6, -0.8], [0.8, -0.6, 0], [0, -0.6, 0.8], [-0.8, -0.6, 0]][i]; K.quad([a[i], a[j], b[j], b[i]], n); K.quad([a[i], a[j], b[j], b[i]].map((p) => [lerp(p[0], cx, 0.03), p[1], lerp(p[2], cz, 0.03)]), n.map((v) => -v)); }
    K.set({c: T.steel, r: 0.4, m: 0.6}); for (let i = 0; i < 4; i++) { const p = b[i], q = b[(i + 1) % 4]; K.box([Math.min(p[0], q[0]) - 0.07, y1 - 0.12, Math.min(p[2], q[2]) - 0.07], [Math.max(p[0], q[0]) + 0.07, y1, Math.max(p[2], q[2]) + 0.07], {faces: 'NSEWTB'}); }
    K.set({c: T.trim, r: 0.4, m: 0.6}); for (const q of [-0.4, 0.4]) K.cyl([x0 + 0.05, m * 0.55, cz + q], [x0 + 0.32, m * 0.55, cz + q], 0.42, 0.42, 20);
    shade(B, s, 0.5, 0.5);
  },
  riser(B, s, K) {
    const T = B.T, x = (s.min[0] + s.max[0]) / 2, z = (s.min[2] + s.max[2]) / 2, r = 0.34;
    K.set({c: T.accent2 ?? 0x2f7f9c, r: 0.38, m: 0.35}).cyl([x, s.min[1], z], [x, s.max[1], z], r, r, 20, {rings: 4, caps: ''}); K.set({c: T.steel, r: 0.35, m: 0.7}); for (const y of [0.05, 2.3, 4.6, 7.2]) K.cyl([x, y, z], [x, y + 0.14, z], r + 0.13, r + 0.13, 20);
    K.set({c: T.second, r: 0.45, m: 0.2}); K.cyl([x + r, 1.35, z], [x + r + 0.3, 1.35, z], 0.05, 0.05, 8); wheel(K, [x + r + 0.3, 1.35, z], [1, 0, 0], 0.26); shade(B, {...s}, 0.3, 0.45);
  },
  hopper(B, s, K) {
    const T = B.T, [x0, , z0] = s.min, [x1, y1, z1] = s.max, y0 = B.room ? s.min[1] : YARD_Y, t = 0.12;
    K.set({c: T.shell2, r: 0.5, m: 0.3, p: PAT.panel, q: 1}).box([x0, y0, z0], [x1, y1, z0 + t]); K.box([x0, y0, z1 - t], [x1, y1, z1]); K.box([x0, y0, z0 + t], [x0 + t, y1, z1 - t]); K.box([x1 - t, y0, z0 + t], [x1, y1, z1 - t]);
    K.set({c: T.dark, r: 0.8}).grid('y', 1, y1 - 0.62, [x0 + t, x1 - t], [z0 + t, z1 - t]); K.set({c: T.steel, r: 0.45, m: 0.6}); for (let x = x0 + 0.35; x < x1 - 0.2; x += 0.34) K.box([x - 0.03, y1 - 0.34, z0 + t], [x + 0.03, y1 - 0.24, z1 - t], {faces: 'EWTB'});
    K.set({c: T.second, r: 0.55, p: PAT.hazard}); for (const [a, b] of [[[x0 - 0.03, z0 - 0.03], [x1 + 0.03, z0 + t + 0.02]], [[x0 - 0.03, z1 - t - 0.02], [x1 + 0.03, z1 + 0.03]], [[x0 - 0.03, z0 + t], [x0 + t + 0.02, z1 - t]], [[x1 - t - 0.02, z0 + t], [x1 + 0.03, z1 - t]]]) K.box([a[0], y1 - 0.09, a[1]], [b[0], y1 + 0.025, b[1]], {bevel: 0.015, faces: 'NSEWTB'});
    shade(B, s, 0.5, 0.5);
  },
  rig(B, s, K) {
    // The cutter of the ice: tracks, a cab, a boom with a drum on the wall.
    const T = B.T, [x0, , z0] = s.min, [x1, y1, z1] = s.max, cx = (x0 + x1) / 2, y0 = YARD_Y;
    for (const q of [-1, 1]) { K.set({c: T.dark, r: 0.85, p: PAT.ribh, q: 2}).box([cx + q * 1.35 - 0.4, y0, z0 + 0.3], [cx + q * 1.35 + 0.4, 0.85, z1 - 0.1], {bevel: 0.2}); K.set({c: T.steel, r: 0.5, m: 0.5}); for (const z of [z0 + 0.8, z0 + 1.7, z0 + 2.6, z1 - 0.7]) K.cyl([cx + q * 1.76, 0.42, z], [cx + q * 1.8, 0.42, z], 0.28, 0.28, 14); }
    K.set({c: T.second, r: 0.42, m: 0.15, p: PAT.panel, q: 1}).box([cx - 1.5, 0.75, z0 + 1.1], [cx + 1.5, 1.9, z1], {bevel: 0.08}); K.set({c: T.trim, r: 0.5, m: 0.3, p: PAT.louvre, q: 1}).box([cx - 1.3, 1.9, z1 - 1.5], [cx + 0.2, 2.45, z1 - 0.15], {bevel: 0.05});
    K.set({c: T.trim, r: 0.45, m: 0.3}).box([cx + 0.35, 1.9, z0 + 1.2], [cx + 1.45, y1, z0 + 2.9], {bevel: 0.06}); K.set({c: 0x24414d, r: 0.1, m: 0.2}).box([cx + 0.45, 2.15, z0 + 1.17], [cx + 1.35, y1 - 0.15, z0 + 1.2], {faces: 'NSEWTB'}); K.box([cx + 1.45, 2.15, z0 + 1.35], [cx + 1.48, y1 - 0.15, z0 + 2.75], {faces: 'NSEWTB'});
    K.set({c: 0xfff2dc, g: 3}).box([cx - 1.1, 1.62, z0 + 1.06], [cx - 0.6, 1.8, z0 + 1.1], {faces: 'NSEWTB'}); K.box([cx + 0.6, 1.62, z0 + 1.06], [cx + 1.1, 1.8, z0 + 1.1], {faces: 'NSEWTB'});
    K.set({c: T.second, r: 0.42, m: 0.15}).slab([cx - 0.5, 2.0, z0 + 0.7], [0.5, 0.55, 2.2], {pitch: -0.25}); K.set({c: T.steel, r: 0.35, m: 0.7}).slab([cx - 0.5, 2.05, z0 - 0.55], [2.2, 0.35, 0.35]);
    const m = mover(B, 'rig_drum', (k) => { k.set({c: T.steel, r: 0.4, m: 0.7}).cyl([-1.15, 0, 0], [1.15, 0, 0], 0.42, 0.42, 20); k.set({c: T.trim, r: 0.5, m: 0.5}); for (let i = 0; i < 40; i++) { const a = i * 2.4, x = -1.05 + i * 0.054; k.cyl([x, Math.cos(a) * 0.4, Math.sin(a) * 0.4], [x, Math.cos(a) * 0.6, Math.sin(a) * 0.6], 0.07, 0.02, 5); } }, {lit: 0.05});
    m.position.set(cx - 0.5, 1.95, z0 - 0.85); B.K.moving.push((dt) => { if (B.far < 300) m.rotation.x -= dt * 5; });
    K.foot(cx - 1.75, z0 + 0.3, cx + 1.75, z1, YARD_Y, 0.5, 0.55);
  },
  ice(B, s, K) {
    K.set({c: 0xbfe0ee, r: 0.3, m: 0, p: PAT.ice});
    rocky(K, [s.min[0], YARD_Y - 0.1, s.min[2]], s.max, {step: 1.25, amp: 1.1, wear: 0.9, scale: 3.0, seed: s.seed ?? 1, keep: nearFace(B), faces: 'SEWT', paint: (p, n) => ({m: clamp((n[1] - 0.35) * 1.8) * 0.85})});
  },
  rock(B, s, K) {
    // The vein shows round the places where it is mined.
    const f = (B.P.spots ?? []).filter((q) => q.kind === 'face');
    K.set({c: 0x8b867e, r: 0.95, p: f.length ? PAT.ore : PAT.rock});
    rocky(K, [s.min[0], YARD_Y - 0.4, s.min[2]], s.max, {step: 1.2, amp: 1.7, wear: 2.2, scale: 2.8, seed: s.seed ?? 1, keep: nearFace(B), paint: f.length ? (p) => {
      let best = f[0], bd = 1e9; for (const q of f) { const d = Math.hypot(p[0] - q.pos[0], (p[1] - q.pos[1]) * 1.1, p[2] - q.pos[2]); if (d < bd) { bd = d; best = q; } }
      return {c: GOOD[best.good] ?? 0x9a5a3c, m: clamp(1.15 - bd / 3.4)};
    } : null});
  },
  slag(B, s, K) {
    K.set({c: 0x3f3a37, r: 0.95, p: PAT.slag});
    rocky(K, [s.min[0], YARD_Y - 0.3, s.min[2]], s.max, {step: 1.1, amp: 1.6, wear: 3.2, scale: 2.4, seed: s.seed ?? 1, paint: (p) => ({m: clamp((p[2] - s.max[2] + 8) / 7) * clamp(1.3 - Math.abs(p[0] - (s.min[0] + s.max[0]) / 2) / 7)})});
  },
  tank(B, s, K) {
    const T = B.T, x = (s.min[0] + s.max[0]) / 2, z = (s.min[2] + s.max[2]) / 2, r = Math.min(s.max[0] - s.min[0], s.max[2] - s.min[2]) / 2, H = s.max[1], c = GOOD[s.good] ?? T.accent, wall = H * 0.86;
    K.set({c: 0x74797e, r: 0.85}).cyl([x, YARD_Y, z], [x, 0.3, z], r * 1.0, r * 0.99, 40); K.set({c: T.shell, r: 0.4, m: 0.2, p: PAT.panel, q: 5}).cyl([x, 0.3, z], [x, wall, z], r * 0.95, r * 0.95, 48, {rings: 5, caps: ''});
    K.set({c, r: 0.4, m: 0.15}).cyl([x, wall * 0.72, z], [x, wall * 0.84, z], r * 0.956, r * 0.956, 48, {caps: ''}); K.set({c: T.shell, r: 0.4, m: 0.2}).ball([x, wall, z], r * 0.95, 48, 6, {t0: 0, t1: Math.PI / 2, sy: (H - wall) / (r * 0.95)});
    K.set({c: T.shell2, r: 0.45, m: 0.35}); for (const y of [0.3, wall * 0.36, wall - 0.12]) K.cyl([x, y, z], [x, y + 0.14, z], r * 0.985, r * 0.985, 48);
    // The ladder with its hoops, the rail on the roof, the number.
    K.set({c: T.second, r: 0.45, m: 0.2}); const lx = x + r * 0.62, lz = z + r * 0.8; for (const q of [-0.25, 0.25]) K.box([lx + q - 0.025, 0.2, lz - 0.02], [lx + q + 0.025, wall + 0.9, lz + 0.03]); for (let y = 0.4; y < wall; y += 0.35) K.box([lx - 0.25, y, lz], [lx + 0.25, y + 0.03, lz + 0.03], {faces: 'NSTB'});
    K.set({c: T.trim, r: 0.5, m: 0.4}); const n = Math.max(10, Math.round(r * 5)); for (let i = 0; i < n; i++) { const a = i / n * 6.283, p = [x + Math.cos(a) * r * 0.94, z + Math.sin(a) * r * 0.94], q = [x + Math.cos(a + 6.283 / n) * r * 0.94, z + Math.sin(a + 6.283 / n) * r * 0.94]; K.cyl([p[0], wall, p[1]], [p[0], wall + 0.95, p[1]], 0.022, 0.022, 5, {caps: ''}); for (const y of [0.5, 0.95]) K.cyl([p[0], wall + y, p[1]], [q[0], wall + y, q[1]], 0.02, 0.02, 5, {caps: ''}); }
    if (s.number) K.word(String(s.number), {pos: [x, wall * 0.5, z + r * 0.956], facing: 'S', h: Math.min(3.4, H * 0.3), color: '#2a3036', px: 128}); K.word({water: 'ВОДА', ice: 'ЛЁД'}[s.good] ?? '', {pos: [x, wall * 0.78, z + r * 0.962], facing: 'S', h: Math.min(1.1, H * 0.1), color: '#ffffff', px: 64});
    K.foot(x - r * 0.8, z - r * 0.8, x + r * 0.8, z + r * 0.8, YARD_Y, r * 0.3, 0.55);
  },
  gantry(B, s, K) {
    // A bridge of pipes: four chords with braces, a grating, a pipe through it.
    const T = B.T, [x0, y0, z0] = s.min, [x1, y1, z1] = s.max, alongX = x1 - x0 > z1 - z0, L = alongX ? x1 - x0 : z1 - z0, a = alongX ? x0 : z0, c0 = alongX ? z0 : x0, c1 = alongX ? z1 : x1;
    const p = (u, y, v) => (alongX ? [a + u, y, v] : [v, y, a + u]);
    K.set({c: T.shell2, r: 0.45, m: 0.35}); for (const v of [c0 + 0.08, c1 - 0.08]) for (const y of [y0 + 0.1, y1 - 0.1]) K.box(p(0, y - 0.08, v - 0.08), p(L, y + 0.08, v + 0.08), {faces: 'NSEWTB', bevel: 0.015, step: 5});
    const n = Math.round(L / 1.6); for (let i = 0; i <= n; i++) for (const v of [c0 + 0.08, c1 - 0.08]) { const u = L * i / n; K.box(p(u - 0.04, y0 + 0.1, v - 0.04), p(u + 0.04, y1 - 0.1, v + 0.04)); if (i < n) K.cyl(p(u, i % 2 ? y0 + 0.14 : y1 - 0.14, v), p(L * (i + 1) / n, i % 2 ? y1 - 0.14 : y0 + 0.14, v), 0.035, 0.035, 5, {caps: ''}); }
    K.set({c: T.steel, r: 0.5, m: 0.5, p: PAT.grate}).box(p(0, y0 + 0.16, c0 + 0.16), p(L, y0 + 0.2, c1 - 0.16), {faces: 'TB'}); K.set({c: T.accent2 ?? 0x2f7f9c, r: 0.38, m: 0.35}).cyl(p(0, (y0 + y1) / 2, (c0 + c1) / 2), p(L, (y0 + y1) / 2, (c0 + c1) / 2), 0.2, 0.2, 14);
    K.set({c: hexOf(T.bay), g: 3}); for (let u = 2.2; u < L - 1; u += 4.4) K.box(p(u - 0.6, y0 - 0.06, (c0 + c1) / 2 - 0.12), p(u + 0.6, y0, (c0 + c1) / 2 + 0.12), {faces: 'NSEWB'});
  },
  // ----- the foundry
  furnace(B, s, K) {
    const T = B.T, x = (s.min[0] + s.max[0]) / 2, z = (s.min[2] + s.max[2]) / 2, y0 = s.min[1], y1 = s.max[1], r = (s.max[0] - s.min[0]) / 2, zf = s.max[2];
    // The hearth, the bell over it, rings and ribs of the cooling.
    K.set({c: T.shell2, r: 0.5, m: 0.35, p: PAT.panel, q: 1}).cyl([x, y0, z], [x, y0 + 4.6, z], r * 0.98, r * 0.98, 48, {rings: 3, caps: ''}); K.set({c: T.trim, r: 0.55, m: 0.35}).cyl([x, y0 + 4.6, z], [x, y1 - 1.6, z], r * 0.98, r * 0.5, 48, {rings: 4, caps: ''}); K.set({c: T.shell2, r: 0.5, m: 0.4}).cyl([x, y1 - 1.6, z], [x, y1, z], r * 0.5, r * 0.5, 36);
    K.set({c: T.steel, r: 0.4, m: 0.6}); for (const y of [y0 + 0.1, y0 + 2.2, y0 + 4.5]) K.cyl([x, y, z], [x, y + 0.24, z], r, r, 48); K.cyl([x, y1 - 1.7, z], [x, y1 - 1.45, z], r * 0.56, r * 0.56, 36);
    for (let i = 0; i < 24; i++) { const a = i / 24 * 6.283 + 0.13; K.set({c: T.shell2, r: 0.5, m: 0.4}).cyl([x + Math.cos(a) * r * 0.985, y0 + 4.7, z + Math.sin(a) * r * 0.985], [x + Math.cos(a) * r * 0.52, y1 - 1.6, z + Math.sin(a) * r * 0.52], 0.09, 0.07, 6, {caps: ''}); }
    // A bustle pipe with its tuyeres.
    K.set({c: T.accent, r: 0.42, m: 0.25}); const R = r * 0.93, yr = y0 + 5.7; for (let i = 0; i < 30; i++) { const a = i / 30 * 6.283, b = (i + 1) / 30 * 6.283; K.cyl([x + Math.cos(a) * R, yr, z + Math.sin(a) * R], [x + Math.cos(b) * R, yr, z + Math.sin(b) * R], 0.24, 0.24, 10, {caps: ''}); if (i % 3 === 0) K.cyl([x + Math.cos(a) * R, yr, z + Math.sin(a) * R], [x + Math.cos(a) * r * 0.97, y0 + 4.2, z + Math.sin(a) * r * 0.97], 0.09, 0.09, 8, {caps: ''}); }
    // The taphole: an arch of brick, the glow inside; sight holes round the hearth.
    K.set({c: 0x5b3a2c, r: 0.9, p: PAT.panel, q: 6}).box([x - 1.7, y0, zf - 1.2], [x + 1.7, y0 + 3.0, zf], {bevel: 0.08}); K.set({c: HOT, g: 3.2, p: PAT.hot}).box([x - 0.75, y0 + 0.65, zf], [x + 0.75, y0 + 1.75, zf + 0.012], {faces: 'S'}); K.set({c: T.trim, r: 0.5, m: 0.4}); for (const q of [-1, 1]) K.box([x + q * 0.95 - 0.2, y0 + 0.2, zf], [x + q * 0.95 + 0.2, y0 + 2.2, zf + 0.22], {bevel: 0.03}); K.box([x - 1.15, y0 + 1.75, zf], [x + 1.15, y0 + 2.2, zf + 0.3], {bevel: 0.04, faces: 'NSEWTB'});
    K.set({c: HOT, g: 2.6, p: PAT.hot}); for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283 + 0.26, c = [x + Math.cos(a) * r * 0.985, y0 + 3.2, z + Math.sin(a) * r * 0.985]; if (Math.sin(a) > 0.92) continue; K.slab(c, [0.36, 0.16, 0.03], {yaw: Math.PI / 2 - a}); }
    // A walk round it.
    const yw = y0 + 4.85; K.set({c: T.steel, r: 0.5, m: 0.5, p: PAT.grate}); for (let i = 0; i < 32; i++) { const a = i / 32 * 6.283, b = (i + 1) / 32 * 6.283, i0 = r * 0.96, o = r * 1.24, q = (an, d, y) => [x + Math.cos(an) * d, y, z + Math.sin(an) * d]; for (const [sg, y] of [[1, yw], [-1, yw - 0.06]]) K.quad([q(a, i0, y), q(b, i0, y), q(b, o, y), q(a, o, y)], [0, sg, 0]); }
    for (let i = 0; i < 32; i++) { const a = i / 32 * 6.283, b = (i + 1) / 32 * 6.283, o = r * 1.23, p = [x + Math.cos(a) * o, yw, z + Math.sin(a) * o], q = [x + Math.cos(b) * o, yw, z + Math.sin(b) * o]; K.set({c: T.second, r: 0.45, m: 0.2}); for (const h of [0.55, 1.05]) K.cyl([p[0], p[1] + h, p[2]], [q[0], q[1] + h, q[2]], 0.025, 0.025, 5, {caps: ''}); if (i % 2 === 0) K.cyl(p, [p[0], p[1] + 1.05, p[2]], 0.025, 0.025, 5, {caps: ''}); if (i % 4 === 0) K.cyl([p[0], yw, p[2]], [x + Math.cos(a) * r * 0.99, yw - 1.3, z + Math.sin(a) * r * 0.99], 0.05, 0.05, 5, {caps: ''}); }
    K.word(`ПЕЧЬ ${s.n ?? 1}`, {pos: [x, y0 + 2.62, zf + 0.02], facing: 'S', h: 0.62, color: '#ffe3b8', glow: 1.1, px: 128});
    shade(B, {...s, min: [s.min[0], 0, s.min[2]]}, 0.6, 0.5);
  },
  launder(B, s, K) {
    // The runner of the metal: a trough on legs, its bed still warm.
    const T = B.T, [x0, y0, z0] = s.min, [x1, y1, z1] = s.max;
    K.set({c: T.shell2, r: 0.55, m: 0.35}).box([x0, y1 - 0.75, z0], [x0 + 0.42, y1, z1], {bevel: 0.04, step: 2, faces: 'NSEWTB'}); K.box([x1 - 0.42, y1 - 0.75, z0], [x1, y1, z1], {bevel: 0.04, step: 2, faces: 'NSEWTB'}); K.set({c: 0x5b3a2c, r: 0.9}).box([x0 + 0.42, y1 - 0.75, z0], [x1 - 0.42, y1 - 0.4, z1], {step: 2, faces: 'NSEWTB'});
    K.set({c: HOT, g: 1.5, p: PAT.hot, q: 1}).grid('y', 1, y1 - 0.37, [x0 + 0.44, x1 - 0.44], cuts(z0, z1, 2)); K.set({c: T.trim, r: 0.5, m: 0.4}); for (let z = z0 + 0.8; z < z1; z += 2.7) for (const x of [x0 + 0.15, x1 - 0.15]) K.box([x - 0.09, y0, z - 0.09], [x + 0.09, y1 - 0.75, z + 0.09]);
    K.set({c: T.second, r: 0.55, p: PAT.hazard}); for (const x of [x0 - 0.01, x1]) K.box([x, y1 - 0.2, z0], [x + 0.01, y1 - 0.06, z1], {faces: 'EW'});
    shade(B, s, 0.4, 0.35);
  },
  filter(B, s, K) {
    const T = B.T, [x0, y0, z0] = s.min, [x1, y1, z1] = s.max, m = lerp(y0, y1, 0.42), n = 3;
    K.set({c: T.shell, r: 0.45, m: 0.2, p: PAT.rib, q: 0}).box([x0, m, z0], [x1, y1, z1], {bevel: 0.08, step: 2, faces: 'NSEWTB'}); K.set({c: T.accent, r: 0.45}).box([x0 - 0.02, y1 - 0.7, z0 - 0.02], [x1 + 0.02, y1 - 0.5, z1 + 0.02]);
    for (let i = 0; i < n; i++) { const a = lerp(x0, x1, i / n) + 0.1, b = lerp(x0, x1, (i + 1) / n) - 0.1, c = (a + b) / 2, cz = (z0 + z1) / 2; K.set({c: T.shell2, r: 0.5, m: 0.35}); const P = [[a, m, z0 + 0.1], [b, m, z0 + 0.1], [b, m, z1 - 0.1], [a, m, z1 - 0.1]], Q = [[c - 0.3, 0.9, cz - 0.3], [c + 0.3, 0.9, cz - 0.3], [c + 0.3, 0.9, cz + 0.3], [c - 0.3, 0.9, cz + 0.3]]; [[0, -0.4, -0.9], [0.9, -0.4, 0], [0, -0.4, 0.9], [-0.9, -0.4, 0]].forEach((N, j) => K.quad([P[j], P[(j + 1) % 4], Q[(j + 1) % 4], Q[j]], N)); K.set({c: T.trim, r: 0.5, m: 0.4}).cyl([c, 0.55, cz], [c, 0.95, cz], 0.32, 0.32, 14); }
    K.set({c: T.trim, r: 0.5, m: 0.4}); for (const x of [x0 + 0.12, x1 - 0.12]) for (const z of [z0 + 0.12, z1 - 0.12]) K.box([x - 0.12, y0, z - 0.12], [x + 0.12, m, z + 0.12], {bevel: 0.02});
    K.set({c: T.steel, r: 0.4, m: 0.6}).tube([[lerp(x0, x1, 0.5), y1, (z0 + z1) / 2], [lerp(x0, x1, 0.5), y1 + 5, (z0 + z1) / 2], [x0 - 9, y1 + 5, (z0 + z1) / 2]], 0.75, 20, {joint: 4});
    shade(B, s, 0.6, 0.4);
  },
  chimney(B, s, K) {
    const T = B.T, x = (s.min[0] + s.max[0]) / 2, z = (s.min[2] + s.max[2]) / 2, r = (s.max[0] - s.min[0]) / 2, y0 = s.min[1], y1 = s.max[1], H = y1 - y0;
    K.set({c: T.trim, r: 0.5, m: 0.3}).cyl([x, y0 - 0.4, z], [x, y0 + 0.9, z], r * 1.5, r * 1.15, 28); for (let i = 0; i < 5; i++) { K.set({c: i % 2 ? 0xe9e6e0 : 0xb8412a, r: 0.55}).cyl([x, lerp(y0 + H * 0.55, y1, i / 5), z], [x, lerp(y0 + H * 0.55, y1, (i + 1) / 5), z], r * 0.86, r * 0.84, 28, {caps: ''}); } K.set({c: T.shell2, r: 0.5, m: 0.3}).cyl([x, y0 + 0.9, z], [x, y0 + H * 0.55, z], r * 0.9, r * 0.86, 28, {caps: '', rings: 3});
    K.set({c: T.steel, r: 0.45, m: 0.5}); for (const y of [y0 + H * 0.3, y0 + H * 0.55, y1 - 0.35]) K.cyl([x, y, z], [x, y + 0.3, z], r, r, 28); K.set({c: 0x14110f, r: 0.95}).cyl([x, y1 - 0.3, z], [x, y1 - 0.02, z], r * 0.7, r * 0.7, 24); K.set({c: 0xff3418, g: 3.4}); for (const q of [-1, 1]) K.box([x + q * r - 0.12, y1 - 0.05, z - 0.12], [x + q * r + 0.12, y1 + 0.16, z + 0.12], {faces: 'NSEWTB'});
  },
  chute(B, s, K) {
    const T = B.T, [x0, , z0] = s.min, [x1, y1, z1] = s.max, cx = (x0 + x1) / 2;
    K.set({c: T.shell2, r: 0.5, m: 0.35, p: PAT.panel, q: 1}).box([x0, 3.4, z1 - 2.4], [x1, y1, z1], {bevel: 0.08, faces: 'NSEWTB'}); K.set({c: T.trim, r: 0.6, m: 0.35}).slab([cx, 3.1, z0 + 2.6], [x1 - x0 - 1.6, 0.3, 7.4], {pitch: 0.42}); for (const q of [-1, 1]) K.slab([cx + q * ((x1 - x0) / 2 - 0.8), 3.4, z0 + 2.6], [0.16, 0.7, 7.4], {pitch: 0.42});
    K.set({c: HOT, g: 0.9, p: PAT.hot, q: 1}).slab([cx, 3.27, z0 + 2.6], [x1 - x0 - 2.2, 0.03, 7.2], {pitch: 0.42, faces: 'T'}); K.set({c: T.trim, r: 0.5, m: 0.4}); for (const x of [x0 + 0.5, x1 - 0.5]) for (const [z, h] of [[z1 - 0.6, 3.4], [z0 + 3.2, 2.7], [z0 + 0.6, 1.6]]) K.box([x - 0.14, YARD_Y, z - 0.14], [x + 0.14, h, z + 0.14], {bevel: 0.02});
    K.foot(x0, z0, x1, z1, YARD_Y, 0.8, 0.45);
  },
  bin(B, s, K) {
    const T = B.T, [x0, , z0] = s.min, [x1, y1, z1] = s.max, t = 0.35, g = GOOD[s.good] ?? 0x9a5a3c;
    K.set({c: 0x8b9095, r: 0.85, p: PAT.panel, q: 0}); K.box([x0, YARD_Y, z0], [x1, y1, z0 + t], {bevel: 0.04, step: 2}); for (const x of [x0, x1 - t]) K.box([x, YARD_Y, z0 + t], [x + t, y1, z1], {bevel: 0.04, step: 2}); K.set({c: 0x8b9095, r: 0.85}).box([x0 + t, YARD_Y, z1 - t], [x1 - t, 0.7, z1], {bevel: 0.04});
    K.set({c: g, r: 0.85, m: 0.15, p: PAT.rock}); rocky(K, [x0 + t, 0.1, z0 + t], [x1 - t, y1 - 0.15, z1 - t * 0.6], {step: 0.6, amp: 0.5, wear: 1.0, scale: 1.0, seed: x0, faces: 'ST'});
    K.set({c: T.accent, r: 0.5}).box([x0 - 0.02, y1 - 0.4, z0 - 0.02], [x1 + 0.02, y1 - 0.25, z0 + 0.01]); shade(B, s, 0.6, 0.5);
  },
  // ----- the workshop
  press(B, s, K) {
    const T = B.T, [x0, y0, z0] = s.min, [x1, y1, z1] = s.max, cx = (x0 + x1) / 2, w = 1.15, y = y1 - y0;
    K.set({c: T.accent2 ?? 0x3d5a72, r: 0.42, m: 0.3, p: PAT.panel, q: 1}); for (const [a, b] of [[x0, x0 + w], [x1 - w, x1]]) K.box([a, y0, z0], [b, y0 + y * 0.72, z1], {bevel: 0.08, step: 2}); K.box([x0 - 0.12, y0 + y * 0.72, z0 - 0.12], [x1 + 0.12, y1, z1 + 0.12], {bevel: 0.1, step: 2, faces: 'NSEWTB'});
    K.set({c: T.trim, r: 0.5, m: 0.4}).box([x0 + w, y0, z0 + 0.4], [x1 - w, y0 + 0.62, z1 + 0.05], {bevel: 0.05}); K.set({c: T.steel, r: 0.3, m: 0.8}).box([x0 + w + 0.1, y0 + 0.62, z0 + 0.6], [x1 - w - 0.1, y0 + 0.78, z1 - 0.1], {bevel: 0.02});
    K.set({c: T.second, r: 0.5, p: PAT.hazard}).box([x0 + w, y0 + 0.3, z1 + 0.05], [x1 - w, y0 + 0.5, z1 + 0.07]); K.set({c: T.accent, r: 0.45}).box([x0 - 0.14, y0 + y * 0.78, z0 - 0.14], [x1 + 0.14, y0 + y * 0.82, z1 + 0.14]);
    K.set({c: 0xfff0d0, g: 2.4}).box([x0 + w + 0.1, y0 + y * 0.715, z1 - 0.5], [x1 - w - 0.1, y0 + y * 0.72, z1 - 0.3], {faces: 'B'}); K.set({c: T.steel, r: 0.4, m: 0.6}); for (const q of [-0.8, 0, 0.8]) K.cyl([cx + q, y1, (z0 + z1) / 2], [cx + q, y1 + 0.7, (z0 + z1) / 2], 0.34, 0.34, 18);
    K.word(`ПРЕСС ${s.n ?? 1}`, {pos: [cx, y0 + y * 0.9, z1 + 0.13], facing: 'S', h: 0.7, color: '#ffffff', glow: 0.9, px: 128});
    const up = y0 + 2.4, m = mover(B, `ram_${s.n ?? 1}`, (k) => { k.set({c: T.steel, r: 0.32, m: 0.75}).box([-(x1 - x0) / 2 + w + 0.06, 0, -1.9], [(x1 - x0) / 2 - w - 0.06, 1.1, 1.7], {bevel: 0.05, faces: 'NSEWTB'}); k.set({c: T.trim, r: 0.5, m: 0.4}).box([-0.8, -0.35, -1.2], [0.8, 0, 1.2], {bevel: 0.04, faces: 'NSEWTB'}); for (const q of [-0.7, 0.7]) k.set({c: 0xcfd5da, r: 0.18, m: 0.95}).cyl([q, 1.1, 0], [q, 4, 0], 0.22, 0.22, 16); }, {lit: 0.32, inside: true});
    m.position.set(cx, up, (z0 + z1) / 2);
    if (s.n === 2) { let t = 0; B.K.moving.push((dt) => { if (B.near > 60) return; t = (t + dt) % 6; m.position.y = up - (t < 0.5 ? smooth(t / 0.5) : t < 1 ? 1 : 1 - smooth((t - 1) / 2)) * 1.25; }); }
    shade(B, {...s, min: [x0, 0, z0]}, 0.5, 0.5);
  },
  armbase(B, s, K) {
    const T = B.T, x = (s.min[0] + s.max[0]) / 2, z = (s.min[2] + s.max[2]) / 2, y = s.max[1];
    K.set({c: T.trim, r: 0.5, m: 0.35}).box([s.min[0], s.min[1], s.min[2]], [s.max[0], s.min[1] + 0.16, s.max[2]], {bevel: 0.03}); K.set({c: T.shell2, r: 0.45, m: 0.3}).cyl([x, s.min[1] + 0.16, z], [x, y, z], 0.5, 0.38, 24); K.set({c: T.accent, g: 1.2}).cyl([x, y - 0.1, z], [x, y - 0.06, z], 0.4, 0.4, 24, {caps: ''});
    shade(B, s, 0.35, 0.45);
  },
  oven(B, s, K) {
    const T = B.T, [x0, y0, z0] = s.min, [x1, y1, z1] = s.max, zc = (z0 + z1) / 2;
    K.set({c: T.shell, r: 0.42, m: 0.2, p: PAT.panel, q: 1}).box([x0, y0 + 0.1, z0], [x1, y1, z1], {bevel: 0.08, step: 1.5}); K.set({c: T.trim, r: 0.6}).box([x0 + 0.05, y0, z0 + 0.05], [x1 - 0.05, y0 + 0.1, z1 - 0.05]); K.set({c: T.accent, r: 0.45}).box([x0 - 0.015, y1 - 0.5, z0 - 0.015], [x1 + 0.015, y1 - 0.36, z1 + 0.015]);
    for (const [x, q] of [[x0, -1], [x1, 1]]) { K.set({c: T.trim, r: 0.5, m: 0.3}).box([x, 0.7, zc - 0.95], [x + q * 0.12, 1.75, zc + 0.95], {bevel: 0.03, faces: 'NSEWTB'}); K.set({c: 0x8ff0a8, g: 0.9}).box([x + q * 0.12, 0.88, zc - 0.7], [x + q * 0.126, 1.55, zc + 0.7], {faces: 'EW'}); }
    K.set({c: T.trim, r: 0.5, p: PAT.louvre, q: 1}).box([x0 + 0.5, y0 + 0.6, z1], [x1 - 0.5, y0 + 1.5, z1 + 0.03]); K.set({c: 0x6fd6ff, g: 0.8, p: PAT.screen, q: 4}).box([x1 - 1.3, y0 + 1.75, z1], [x1 - 0.5, y0 + 2.15, z1 + 0.02], {faces: 'S'}); K.set({c: T.steel, r: 0.4, m: 0.6}).cyl([(x0 + x1) / 2, y1, zc], [(x0 + x1) / 2, y1 + 3, zc], 0.3, 0.3, 16);
    shade(B, s, 0.5, 0.45);
  },
  teststand(B, s, K) {
    const T = B.T, [x0, y0, z0] = s.min, [x1, y1, z1] = s.max;
    K.set({c: T.shell, r: 0.42, m: 0.15, p: PAT.panel, q: 6}).box([x0, y0 + 0.1, z0], [x1, y1 - 0.08, z1], {bevel: 0.03}); K.set({c: T.trim, r: 0.6}).box([x0 + 0.05, y0, z0 + 0.02], [x1 - 0.05, y0 + 0.1, z1 - 0.08]); K.set({c: 0xa9b1b8, r: 0.3, m: 0.75, p: PAT.brushed}).box([x0 - 0.02, y1 - 0.08, z0], [x1 + 0.02, y1, z1 + 0.02], {bevel: 0.015}); K.set({c: T.accent, g: 1.1}).box([x0 + 0.1, y1 - 0.13, z1], [x1 - 0.1, y1 - 0.11, z1 + 0.012]);
    K.set({c: T.trim, r: 0.45, m: 0.35}).box([x0, y1, z0], [x1, y1 + 1.0, z0 + 0.12], {bevel: 0.02}); K.set({c: 0x6fd6ff, g: 0.8, p: PAT.screen, q: 3}).box([x0 + 0.2, y1 + 0.35, z0 + 0.12], [x0 + 1.3, y1 + 0.88, z0 + 0.126], {faces: 'S'});
    shade(B, s, 0.35, 0.45);
  },
  // ----- the greenhouses
  sill(B, s, K) {
    const T = B.T; K.set({c: 0xb9bdb6, r: 0.75, p: PAT.panel, q: 1}).box([s.min[0], YARD_Y, s.min[2]], [s.max[0], s.max[1] - 0.08, s.max[2]], {step: 3}); K.set({c: T.trim, r: 0.45, m: 0.3}).box([s.min[0] - 0.05, s.max[1] - 0.08, s.min[2] - 0.05], [s.max[0] + 0.05, s.max[1], s.max[2] + 0.05], {bevel: 0.02, faces: 'NSEWTB', step: 4});
  },
  plants(B, s, K) {
    const T = B.T, [x0, y0, z0] = s.min, [x1, y1, z1] = s.max;
    K.set({c: T.shell, r: 0.5, m: 0.08, p: PAT.panel, q: 1}).box([x0 + 0.05, y0 + 0.12, z0 + 0.05], [x1 - 0.05, y1 - 0.06, z1 - 0.05], {step: 2.4}); K.set({c: T.trim, r: 0.6, m: 0.2}).box([x0 + 0.12, y0, z0 + 0.12], [x1 - 0.12, y0 + 0.12, z1 - 0.12]);
    K.set({c: T.accent, r: 0.45, m: 0.1}); for (const [a, b] of [[[x0, z0], [x1, z0 + 0.09]], [[x0, z1 - 0.09], [x1, z1]], [[x0, z0 + 0.09], [x0 + 0.09, z1 - 0.09]], [[x1 - 0.09, z0 + 0.09], [x1, z1 - 0.09]]]) K.box([a[0], y1 - 0.1, a[1]], [b[0], y1, b[1]], {bevel: 0.02, faces: 'NSEWTB', step: 3});
    K.set({c: 0x3a2b20, r: 0.98, p: PAT.gravel}).grid('y', 1, y1 - 0.05, [x0 + 0.09, x1 - 0.09], cuts(z0 + 0.09, z1 - 0.09, 2.4)); shade(B, s, 0.4, 0.4);
    ((B.beds ??= {})[s.crop] ??= []).push(s);
  },
  cranelegs(B, s, K) {
    const T = B.T, [x0, , z0] = s.min, [x1, y1, z1] = s.max;
    K.set({c: T.second, r: 0.45, m: 0.2}).box([x0 + 0.12, 0.8, z0 + 0.12], [x1 - 0.12, y1, z1 - 0.12], {bevel: 0.08, step: 4}); K.set({c: T.trim, r: 0.5, m: 0.4}).box([x0 - 0.3, YARD_Y, z0 - 0.9], [x1 + 0.3, 0.8, z1 + 0.9], {bevel: 0.08}); for (const z of [z0 - 0.4, z1 + 0.4]) K.cyl([x0 - 0.36, 0.36, z], [x1 + 0.36, 0.36, z], 0.36, 0.36, 18);
    K.foot(x0 - 0.3, z0 - 0.9, x1 + 0.3, z1 + 0.9, YARD_Y, 0.5, 0.5);
  },
};
/** A hand wheel of a valve at `c`, its axis `n`. */
function wheel(K, c, n, r) {
  const u = Math.abs(n[1]) > 0.5 ? [1, 0, 0] : [0, 1, 0], v = [n[1] * u[2] - n[2] * u[1], n[2] * u[0] - n[0] * u[2], n[0] * u[1] - n[1] * u[0]], p = (a) => c.map((q, i) => q + (u[i] * Math.cos(a) + v[i] * Math.sin(a)) * r);
  for (let i = 0; i < 14; i++) K.cyl(p(i / 14 * 6.283), p((i + 1) / 14 * 6.283), 0.028, 0.028, 6, {caps: ''}); for (let i = 0; i < 3; i++) K.cyl(p(i * 1.047), p(i * 1.047 + Math.PI), 0.018, 0.018, 5, {caps: ''});
}

const decor = {
  incline(B, d, K) {
    // The covered belt from the quarry into the hall.
    const T = B.T, [a, b] = [d.from, d.to], v = b.map((q, i) => q - a[i]), L = Math.hypot(...v), yaw = Math.atan2(-v[0], -v[2]), pitch = Math.asin(v[1] / L), m = a.map((q, i) => q + v[i] / 2), w = d.w ?? 1.5;
    K.with(null, () => {
      K.out('shell');
      const at = (dy, du = 0) => [m[0] - Math.sin(yaw) * 0 + Math.cos(yaw) * du, m[1] + dy, m[2] - Math.sin(yaw) * du];
      K.set({c: T.shell2, r: 0.5, m: 0.3, p: PAT.panel, q: 1}).slab(at(0.05), [w + 0.5, 0.34, L], {yaw, pitch}); K.set({c: T.shell, r: 0.45, m: 0.2, p: PAT.rib, q: 0}).slab(at(1.85), [w + 0.7, 0.22, L], {yaw, pitch}); for (const q of [-1, 1]) { K.slab(at(0.55, q * (w / 2 + 0.22)), [0.08, 0.8, L], {yaw, pitch}); K.set({c: 0x24414d, r: 0.1, m: 0.1}).slab(at(1.34, q * (w / 2 + 0.22)), [0.05, 0.8, L], {yaw, pitch}); K.set({c: T.shell, r: 0.45, m: 0.2, p: PAT.rib, q: 0}); }
      K.set({c: T.trim, r: 0.5, m: 0.4}); const n = Math.round(L / 3); for (let i = 0; i <= n; i++) for (const q of [-1, 1]) { const k = i / n - 0.5; K.slab([m[0] + v[0] * k + Math.cos(yaw) * q * (w / 2 + 0.25), m[1] + v[1] * k + 0.95, m[2] + v[2] * k - Math.sin(yaw) * q * (w / 2 + 0.25)], [0.12, 1.9, 0.14], {yaw}); }
      K.set({c: T.shell2, r: 0.5, m: 0.3, p: PAT.panel, q: 1}).box([a[0] - 1.1, YARD_Y, a[2] - 1.4], [a[0] + 1.1, 2.3, a[2] + 1.6], {bevel: 0.08});
    });
  },
  pipes(B, d, K) {
    // (`r` marks what the district adds to an old place, so its pipes say `rad`.)
    const T = B.T, c = d.c ?? T.accent2 ?? 0x2f7f9c, R = d.rad ?? d.r;
    K.with(null, () => {
      K.out('shell');
      d.runs.forEach((run, i) => { K.set({c: i % 2 ? T.steel : c, r: 0.38, m: i % 2 ? 0.7 : 0.35}).tube(run, R, 14, {joint: 6}); });
      if (d.legs) for (const run of d.runs) for (let i = 0; i + 1 < run.length; i++) {
        const [a, b] = [run[i], run[i + 1]], L = Math.hypot(b[0] - a[0], b[2] - a[2]); if (Math.abs(a[1] - b[1]) > 0.1 || L < 5 || a[1] > 3.5) continue;
        for (let u = 3; u < L - 1; u += 6) { const x = lerp(a[0], b[0], u / L), z = lerp(a[2], b[2], u / L), al = Math.abs(b[0] - a[0]) > Math.abs(b[2] - a[2]); K.set({c: T.trim, r: 0.5, m: 0.4}); K.box([x - 0.08, YARD_Y, z - 0.08], [x + 0.08, a[1] - R, z + 0.08]); K.box([x - (al ? 0.08 : 0.4), a[1] - R - 0.1, z - (al ? 0.4 : 0.08)], [x + (al ? 0.08 : 0.4), a[1] - R, z + (al ? 0.4 : 0.08)], {faces: 'NSEWTB'}); }
      }
    });
  },
  fillarm(B, d, K) {
    // The joint a filling arm hangs on; the arm folded up is a stand-in until the bay's part draws its own.
    const T = B.T, [x, y, z] = d.pos;
    K.set({c: T.trim, r: 0.5, m: 0.4}).cyl([x, y, z], [x, y + 0.5, z], 0.32, 0.32, 18); const m = mover(B, `arm_${d.id}`, (k) => { k.set({c: T.accent2 ?? 0x2f7f9c, r: 0.38, m: 0.3}).cyl([0, 0, 0], [0, -0.55, 0], 0.17, 0.17, 14); k.cyl([0, -0.55, 0], [-2.1 * (d.side ?? 1), -0.35, 0], 0.13, 0.13, 12); k.set({c: T.dark, r: 0.8}).tube([[-2.1 * (d.side ?? 1), -0.35, 0], [-2.25 * (d.side ?? 1), -0.8, 0], [-1.6 * (d.side ?? 1), -1.0, 0], [-1.2 * (d.side ?? 1), -0.7, 0]], 0.1, 10); k.set({c: T.second, r: 0.45}).ball([0, -0.55, 0], 0.24, 14, 8); }, {lit: 0.2});
    m.position.set(x, y, z); void K;
  },
  flue(B, d, K) { const T = B.T; K.set({c: T.steel, r: 0.42, m: 0.55}).cyl([d.x, d.y[0], d.z], [d.x, d.y[1], d.z], d.r, d.r, 32, {rings: 4, caps: ''}); K.set({c: T.trim, r: 0.5, m: 0.4}); for (const y of [d.y[0] + 0.2, lerp(...d.y, 0.5), d.y[1] - 0.5]) K.cyl([d.x, y, d.z], [d.x, y + 0.28, d.z], d.r + 0.18, d.r + 0.18, 32); },
  bridgecrane(B, d, K) {
    const T = B.T, [x0, x1] = d.x, [z0, z1] = d.z, y = d.y, r = B.roomAt([(x0 + x1) / 2, y, (z0 + z1) / 2]); if (r) K.in(r.light, 'in');
    K.set({c: T.trim, r: 0.5, m: 0.4}); for (const z of [z0, z1]) K.box([x0, y - 0.7, z - 0.22], [x1, y - 0.1, z + 0.22], {faces: 'NSEWTB', bevel: 0.03, step: 5});
    const W = z1 - z0, lit = 0.24, bridge = mover(B, `${d.id}_bridge`, (k) => { k.set({c: T.second, r: 0.42, m: 0.2}); for (const q of [-1.1, 1.1]) k.box([q - 0.22, 0, -W / 2], [q + 0.22, 1.1, W / 2], {bevel: 0.05, faces: 'NSEWTB'}); k.set({c: T.trim, r: 0.5, m: 0.4}); for (const q of [-1, 1]) k.box([-1.7, -0.1, q * W / 2 - 0.3], [1.7, 0.5, q * W / 2 + 0.3], {bevel: 0.05, faces: 'NSEWTB'}); k.set({c: T.trim, r: 0.6, p: PAT.hazard}); for (const q of [-1.33, 1.33]) k.box([q - 0.005, 0.7, -W / 2 + 1], [q + 0.005, 0.95, W / 2 - 1], {faces: 'EW'}); }, {lit, inside: true, noCast: true});
    const drop = d.ladle ? 4.2 : 1.7, trolley = mover(B, d.ladle ? 'ladle' : `${d.id}_trolley`, (k) => {
      k.set({c: T.shell2, r: 0.45, m: 0.3}).box([-1.3, 1.1, -0.9], [1.3, 1.6, 0.9], {bevel: 0.05, faces: 'NSEWTB'}); k.set({c: T.trim, r: 0.5, m: 0.5}); for (const a of [-0.5, 0.5]) for (const b of [-0.12, 0.12]) k.box([a - 0.015, -drop, b - 0.015], [a + 0.015, 1.1, b + 0.015]);
      if (d.ladle) { k.set({c: 0x4a3a33, r: 0.8, m: 0.2}).cyl([0, -drop - 2.4, 0], [0, -drop - 0.5, 0], 0.95, 1.15, 28); k.set({c: T.steel, r: 0.4, m: 0.6}); for (const h of [-2.0, -0.75]) k.cyl([0, -drop + h, 0], [0, -drop + h + 0.16, 0], 1.18, 1.2, 28, {caps: ''}); k.box([-1.4, -drop - 0.15, -0.14], [1.4, -drop + 0.12, 0.14], {bevel: 0.03, faces: 'NSEWTB'}); for (const q of [-1.3, 1.3]) k.box([q - 0.07, -drop - 1.5, -0.1], [q + 0.07, -drop, 0.1]); k.set({c: HOT, g: 3, p: PAT.hot}).cyl([0, -drop - 0.62, 0], [0, -drop - 0.55, 0], 1.0, 1.0, 24); }
      else { k.set({c: T.second, r: 0.45, m: 0.2}).box([-0.65, -drop - 0.45, -0.2], [0.65, -drop, 0.2], {bevel: 0.05, faces: 'NSEWTB'}); k.set({c: T.trim, r: 0.4, m: 0.7}).tube([[0, -drop - 0.45, 0], [0, -drop - 0.85, 0], [0.2, -drop - 1.05, 0], [0.32, -drop - 0.85, 0]], 0.06, 8); }
    }, {lit, inside: true, noCast: true});
    const [a, b] = d.run ?? [x0 + 6, x1 - 6], [p, q] = d.across ?? [z0 + 6, z1 - 6], T1 = Math.max(30, Math.abs(b - a) * 1.8); let t = 7;
    const set = () => { const x = lerp(a, b, shuttle(t, T1, 0.3)); bridge.position.set(x, y, (z0 + z1) / 2); trolley.position.set(x, y, lerp(p, q, shuttle(t + 9, T1 * 0.61, 0.4))); }; set();
    B.K.moving.push((dt) => { if (B.near < 70 && bridge.visible) { t += dt; set(); } });
  },
  arm(B, d) { (B.robots ??= []).push(d); },
  target(B, d, K) {
    const s = d.size ?? 1.4, [x, y, z] = d.pos, T = B.T;
    K.set({c: T.trim, r: 0.6}).box([x - 0.02, y - s / 2 - 0.12, z - s / 2 - 0.12], [x + 0.2, y + s / 2 + 0.12, z + s / 2 + 0.12], {bevel: 0.03, faces: 'NSEWTB'}); K.set({c: 0xe9e6dc, r: 0.8}).box([x - 0.04, y - s / 2, z - s / 2], [x - 0.02, y + s / 2, z + s / 2], {faces: 'W'});
    [[0.46, 0x20252a], [0.36, 0xe9e6dc], [0.26, 0x20252a], [0.16, 0xe9e6dc], [0.07, 0xd8341f]].forEach(([r, c], i) => K.set({c, r: 0.8}).cyl([x - 0.041 - i * 0.002, y, z], [x - 0.043 - i * 0.002, y, z], r * s, r * s, 40)); K.set({c: 0xfff0d0, g: 2.8}).box([x - 0.5, y + s / 2 + 0.3, z - s / 2], [x - 0.4, y + s / 2 + 0.36, z + s / 2], {faces: 'NSEWB'});
  },
  gantry(B, d, K) {
    // The crane of the container yard: a beam on four legs, a trolley that goes along it.
    const T = B.T, [x0, x1] = d.x, [z0, z1] = d.z, h = d.h;
    K.with(null, () => {
      K.out('shell'); K.set({c: T.second, r: 0.45, m: 0.2}); for (const z of [z0, z1]) { K.box([x0 - 3.4, h, z - 0.55], [x1 + 3.4, h + 1.6, z + 0.55], {bevel: 0.1, faces: 'NSEWTB', step: 5}); } for (const x of [x0 - 3, x0, x1, x1 + 3]) K.box([x - 0.4, h + 0.3, z0], [x + 0.4, h + 1.2, z1], {bevel: 0.06, faces: 'NSEWTB', step: 4}); for (const x of [x0, x1]) K.box([x - 0.35, 5.2, z0], [x + 0.35, 6, z1], {bevel: 0.06, faces: 'NSEWTB', step: 4});
      K.set({c: T.trim, r: 0.6, p: PAT.hazard, q: 1}); for (const z of [z0 - 0.56, z1 + 0.56]) K.box([x0 - 3.4, h + 0.2, z - 0.01], [x1 + 3.4, h + 0.7, z + 0.01], {faces: 'NS'}); K.set({c: T.shell, r: 0.4, m: 0.15}).box([x0 - 1.2, h - 2.4, z1 + 0.7], [x0 + 1.4, h - 0.2, z1 + 3], {bevel: 0.08, faces: 'NSEWTB'}); K.set({c: 0x24414d, r: 0.1}).box([x0 - 1.0, h - 1.9, z1 + 3], [x0 + 1.2, h - 0.6, z1 + 3.03], {faces: 'NSEWTB'}); K.set({c: 0xff3418, g: 3}); for (const x of [x0 - 3.2, x1 + 3.2]) K.box([x - 0.15, h + 1.6, z0 - 0.15], [x + 0.15, h + 1.9, z0 + 0.15], {faces: 'NSEWTB'});
    });
    const W = z1 - z0, m = mover(B, `${d.id}_trolley`, (k) => { k.set({c: T.shell2, r: 0.45, m: 0.3}).box([-2, 1.6, -W / 2 - 0.4], [2, 2.6, W / 2 + 0.4], {bevel: 0.08, faces: 'NSEWTB'}); k.set({c: T.trim, r: 0.5, m: 0.5}); for (const a of [-1.6, 1.6]) for (const b of [-0.9, 0.9]) k.box([a - 0.03, -4.4, b - 0.03], [a + 0.03, 1.6, b + 0.03]); k.set({c: T.second, r: 0.45, m: 0.2}).box([-3, -4.9, -1.2], [3, -4.4, 1.2], {bevel: 0.05, faces: 'NSEWTB'}); k.set({c: 0x3f5d78, r: 0.55, m: 0.15, p: PAT.container}).box([-3.02, -7.5, -1.19], [3.02, -4.9, 1.19], {faces: 'NSEWTB'}); }, {lit: 0.02});
    let t = 3; const set = () => m.position.set(lerp(x0 + 4, x1 - 4, shuttle(t, 90, 0.3)), h, (z0 + z1) / 2); set(); B.K.moving.push((dt) => { t += dt; set(); });
  },
  vault(B, d, K) {
    // A long glass vault: ribs, purlins, panes, tubes of grow light over the beds.
    const T = B.T, r = B.rooms[d.id], [z0, z1] = d.z, n = 12, y = (t) => d.sill + (d.h - d.sill) * Math.sin(t) ** 0.72, x = (t) => d.x - Math.cos(t) * (d.hw + 0.2) * (1 - 0.0 * Math.sin(t)), A = Array.from({length: n + 1}, (_, i) => Math.PI * i / n), m = Math.round((z1 - z0) / 3), L = z1 - z0;
    K.with(null, () => {
      K.in(r.light, 'in');
      K.set({c: 0x9fb6a2, r: 0.55, p: PAT.tile, q: 0}).grid('y', 1, 0, cuts(d.x - d.hw, d.x + d.hw, 1.75), cuts(z0, z1, 2)); K.set({c: 0x5f6a62, r: 0.7, p: PAT.grate}); for (const q of [-2.55, 2.55]) K.grid('y', 1, 0.004, [d.x + q - 0.5, d.x + q + 0.5], cuts(z0 + 0.5, z1 - 0.5, 3));
      // Panes: inside and outside are one sheet.
      K.set({c: 0xa9d6c4, r: 0.06}); for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = A[i], b = A[i + 1], za = z0 + L * j / m, zb = z0 + L * (j + 1) / m, N = [-Math.cos((a + b) / 2), Math.sin((a + b) / 2) * 1.2, 0], l = Math.hypot(...N); K.quad([[x(a), y(a), za], [x(b), y(b), za], [x(b), y(b), zb], [x(a), y(a), zb]], N.map((v) => v / l), null, {kind: 'glass'}); }
      K.out('shell', (px, py, pz, nx, ny, nz, o) => { r.light(px, py, pz, -nx, -ny, -nz, o); for (let i = 0; i < 3; i++) o[i] *= 0.6; o[3] = 1; });
      const seg = (p, q, w) => K.cyl(p, q, w, w, 6, {caps: ''});
      K.set({c: 0xd8e0d8, r: 0.4, m: 0.25}); for (let j = 0; j <= m; j++) { const z = z0 + L * j / m; for (let i = 0; i < n; i++) seg([x(A[i]), y(A[i]), z], [x(A[i + 1]), y(A[i + 1]), z], j % 2 ? 0.045 : 0.085); } for (let i = 1; i < n; i++) { const w = i % 3 ? 0.03 : 0.06; for (let j = 0; j < m; j += 4) seg([x(A[i]), y(A[i]), z0 + L * j / m], [x(A[i]), y(A[i]), z0 + L * Math.min(m, j + 4) / m], w); }
      // From outside the vault stands full of its own light.
      K.set({c: 0xe2f2c0, r: 0.5, g: 0.5}); for (let i = 0; i < n; i++) { const a = A[i], b = A[i + 1], N = [-Math.cos((a + b) / 2), Math.sin((a + b) / 2), 0]; K.quad([[x(a), y(a) + 0.03, z0], [x(b), y(b) + 0.03, z0], [x(b), y(b) + 0.03, z1], [x(a), y(a) + 0.03, z1]], N, null, {kind: 'glow'}); }
      // The far end: panes in a frame; the near end leans on the row of rooms.
      for (const [z, lo] of [[z0, d.sill], [z1 - 0.1, d.row ?? 5.6]]) { const Y = (i) => Math.max(lo, y(A[i])); K.in(r.light, 'in'); K.set({c: 0xa9d6c4, r: 0.06}); for (let i = 0; i < n; i++) if (Y(i) + Y(i + 1) > lo * 2 + 0.02) K.quad([[x(A[i]), lo, z], [x(A[i + 1]), lo, z], [x(A[i + 1]), Y(i + 1), z], [x(A[i]), Y(i), z]], [0, 0, -1], null, {kind: 'glass'}); K.out('shell'); K.set({c: 0xd8e0d8, r: 0.4, m: 0.25}); for (let i = 1; i < n; i++) if (Y(i) > lo) seg([x(A[i]), lo, z], [x(A[i]), Y(i), z], 0.045); if (lo < 3) K.cyl([x(A[2]), 3.1, z], [x(A[n - 2]), 3.1, z], 0.05, 0.05, 6); }
      // Lamps over the rows.
      K.in(r.light, 'in'); for (const q of [-4.9, 0, 4.9]) { const Y = q ? 3.35 : 4.6; for (let z = z0 + 1; z < z1 - 3; z += 6) { K.set({c: T.trim, r: 0.5, m: 0.3}).box([d.x + q - 0.12, Y, z], [d.x + q + 0.12, Y + 0.09, z + 5.2], {faces: 'NSEWT'}); K.set({c: 0xffe3ea, g: 3}).box([d.x + q - 0.09, Y - 0.025, z + 0.05], [d.x + q + 0.09, Y, z + 5.15], {faces: 'NSEWB'}); for (const k of [0.8, 4.4]) K.set({c: T.trim, r: 0.5}).box([d.x + q - 0.012, Y + 0.09, z + k], [d.x + q + 0.012, y(Math.acos(Math.abs(q) / (d.hw + 0.2))) - 0.04, z + k + 0.024]); } }
      // The water line along the walls.
      K.set({c: 0x3f9fd0, r: 0.4, m: 0.2}); for (const q of [-1, 1]) K.tube([[d.x + q * (d.hw - 0.15), 1.25, z0 + 0.5], [d.x + q * (d.hw - 0.15), 1.25, z1 - 1]], 0.06, 10, {joint: 5});
      K.chunk = 'far'; K.fn = null; K.set({c: 0xb6e2a4, g: 0.16}); for (let i = 0; i < n; i++) K.quad([[x(A[i]), y(A[i]) - 0.05, z0], [x(A[i + 1]), y(A[i + 1]) - 0.05, z0], [x(A[i + 1]), y(A[i + 1]) - 0.05, z1], [x(A[i]), y(A[i]) - 0.05, z1]], [-Math.cos((A[i] + A[i + 1]) / 2), Math.sin((A[i] + A[i + 1]) / 2), 0]);
    });
  },
  portal(B, d, K) {
    // The gate of a place: two posts (or one with an arm), a board with its name over the road.
    const T = B.T, [x, , z] = d.pos, w = d.w, h = d.h, lo = d.side > 0 ? x - w * 0.35 : x - w, hi = d.side < 0 ? x + w * 0.35 : x + w, mid = (lo + hi) / 2, half = (hi - lo) / 2;
    K.with(null, () => {
      K.out('shell');
      for (const q of d.side ? [d.side] : [-1, 1]) {
        K.set({c: T.trim, r: 0.6, m: 0.2}).box([x + q * w - 0.55, YARD_Y - 0.1, z - 0.55], [x + q * w + 0.55, 0.5, z + 0.55], {bevel: 0.06});
        K.set({c: T.shell, r: 0.45, m: 0.2, p: PAT.panel, q: 4}).box([x + q * w - 0.38, 0.5, z - 0.38], [x + q * w + 0.38, h, z + 0.38], {bevel: 0.06, step: 2});
        for (const s of [-1, 1]) K.set({c: T.accent, g: 1.5}).box([x + q * w - 0.05, 0.9, z + s * 0.386 - 0.006], [x + q * w + 0.05, h - 1.9, z + s * 0.386 + 0.006], {faces: 'NSEWTB'});
      }
      K.set({c: T.trim, r: 0.45, m: 0.3}).box([lo - 0.5, h - 1.55, z - 0.3], [hi + 0.5, h - 0.1, z + 0.3], {bevel: 0.06, faces: 'NSEWTB', step: 3});
      K.set({c: T.accent, r: 0.45}).box([lo - 0.52, h - 0.1, z - 0.34], [hi + 0.52, h + 0.1, z + 0.34], {bevel: 0.04, faces: 'NSEWTB', step: 3});
      K.set({c: T.line, g: 2}).box([lo, h - 1.6, z - 0.1], [hi, h - 1.55, z + 0.1], {faces: 'NSEWB'});
      K.word(d.text.toUpperCase(), {pos: [mid, h - 0.82, z + 0.305], facing: 'S', h: 1.15, w: half * 2 - 0.6, color: '#ffffff', glow: 1.5, px: 128});
      K.word('ВЫЕЗД', {pos: [mid + (d.side ? 0 : half * 0.42), h - 0.82, z - 0.305], facing: 'N', h: 0.9, color: '#ffffff', glow: 1.2, px: 128});
    });
  },
};

/** The robots of the assembly line: a turning base, two links, a tool; three meshes for all of them. */
function robots(B) {
  const list = B.robots; if (!list?.length) return;
  const T = B.T, n = list.length, l1 = 1.35, l2 = 1.25, o = {lit: 0.4, inside: true};
  const base = many(B, 'robot_base', n, (k) => { k.set({c: T.accent, r: 0.4, m: 0.2}).cyl([0, 0, 0], [0, 0.32, 0], 0.36, 0.33, 24); k.box([-0.3, 0.3, -0.2], [-0.16, 0.85, 0.2], {bevel: 0.04, faces: 'NSEWTB'}); k.box([0.16, 0.3, -0.2], [0.3, 0.85, 0.2], {bevel: 0.04, faces: 'NSEWTB'}); }, o);
  const a = many(B, 'robot_lower', n, (k) => { k.set({c: T.accent, r: 0.4, m: 0.2}).box([-0.13, -0.16, -0.17], [0.13, l1 + 0.14, 0.17], {bevel: 0.06, faces: 'NSEWTB'}); k.set({c: T.trim, r: 0.4, m: 0.5}); for (const y of [0, l1]) k.cyl([-0.24, y, 0], [0.24, y, 0], 0.19, 0.19, 20); k.set({c: T.trim, r: 0.7}).tube([[0.16, 0.1, 0.12], [0.2, l1 * 0.5, 0.2], [0.16, l1 - 0.1, 0.12]], 0.03, 7); }, o);
  const b = many(B, 'robot_upper', n, (k) => { k.set({c: T.accent, r: 0.4, m: 0.2}).box([-0.1, -0.05, -0.12], [0.1, l2 * 0.62, 0.12], {bevel: 0.05, faces: 'NSEWTB'}); k.set({c: T.shell, r: 0.35, m: 0.4}).cyl([0, l2 * 0.6, 0], [0, l2 * 0.95, 0], 0.08, 0.07, 16); k.set({c: T.trim, r: 0.4, m: 0.5}).cyl([0, l2 * 0.95, 0], [0, l2, 0], 0.13, 0.13, 18); for (const q of [-0.09, 0.09]) k.box([q - 0.02, l2, -0.05], [q + 0.02, l2 + 0.2, 0.05], {faces: 'NSEWTB'}); k.set({c: 0x7ce0ff, g: 1.6}).cyl([0, l2 * 0.9, 0], [0, l2 * 0.93, 0], 0.082, 0.082, 16, {caps: ''}); }, o);
  for (const m of [base, a, b]) m.userData.noCast = true;
  const M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ'), one = new THREE.Vector3(1, 1, 1), v = new THREE.Vector3(); let t = 0;
  const pose = () => {
    list.forEach((d, i) => {
      // From the bin behind to the belt and back.
      const u = (t * 0.22 + d.phase * 0.37) % 1, k = u < 0.4 ? smooth(u / 0.25) : 1 - smooth((u - 0.5) / 0.25), dip = Math.sin(clamp((u - 0.25) / 0.2) * Math.PI) + Math.sin(clamp((u - 0.75) / 0.2) * Math.PI);
      const [x, y, z] = d.pos, sx = d.to[0] - x, sz = d.to[2] - z, yaw = Math.atan2(-sx, -sz) + (1 - k) * 2.3, r = Math.hypot(sx, sz) * lerp(0.62, 0.86, k), H = lerp(1.55, 0.55, clamp(dip)) - 0.55;
      const D = clamp(Math.hypot(r, H), 0.4, l1 + l2 - 0.03), al = Math.acos(clamp((l1 * l1 + D * D - l2 * l2) / (2 * l1 * D), -1, 1)), be = Math.acos(clamp((l1 * l1 + l2 * l2 - D * D) / (2 * l1 * l2), -1, 1)), el = Math.atan2(H, r) + al;
      base.setMatrixAt(i, M.compose(v.set(x, y, z), q.setFromEuler(e.set(0, yaw, 0)), one));
      const p1 = el - Math.PI / 2, s0 = y + 0.6, f = [-Math.sin(yaw), -Math.cos(yaw)];
      a.setMatrixAt(i, M.compose(v.set(x, s0, z), q.setFromEuler(e.set(p1, yaw, 0)), one));
      const ex = Math.cos(el) * l1, ey = Math.sin(el) * l1, p2 = el - (Math.PI - be) - Math.PI / 2;
      b.setMatrixAt(i, M.compose(v.set(x + f[0] * ex, s0 + ey, z + f[1] * ex), q.setFromEuler(e.set(p2, yaw, 0)), one));
    });
    for (const m of [base, a, b]) m.instanceMatrix.needsUpdate = true;
  };
  pose(); B.K.moving.push((dt) => { if (B.near < 60) { t += dt; pose(); } });
}

// ---------- the places ----------

const heat = (list) => () => list.map(([p, i, r]) => ({p, c: [1, 0.42, 0.13], i, r}));
const grow = (r) => { const cx = (r.min[0] + r.max[0]) / 2, out = []; for (const q of [-4.9, 0, 4.9]) for (let z = r.min[2] + 3.5; z < r.max[2] - 2; z += 6) out.push({p: [cx + q, q ? 3.35 : 4.6, z], c: [1, 0.86, 0.9], i: 1, r: 11, hidden: true}); return out; };
const FOOT = {c: 0x596067, r: 0.55, m: 0.05, p: PAT.tile, q: 0};

const themes = {
  hub: {accent: 0xe8752a, second: 0xf2c230, rack: 0x2f5f86, aisles: {hub_hall: [[-46.8, -16.4, 22.6, -13.8], [20.2, -68, 22.6, -16.4], [-24.6, -66, -22.2, -16.4]]},
    rooms: {hub_hall: {sun: true}}, walks: [[[-55.4, -4.6], [-55.4, 14], [-46, 14]]]},
  icework: {accent: 0x2fa3c4, accent2: 0x2f7f9c, second: 0xf2c230, shell: 0xa7b1b8, seat: 0x2fa3c4, blanket: 0x3f6f84, line: 0xe6f6ff, aisles: {pump_hall: [[-50.4, -15.2, -22, -13.6]]}, bay: [0.88, 0.96, 1], rooms: {pump_hall: {level: 0.46}}},
  smelter: {accent: 0xd9532a, second: 0xf2b630, shell: 0x8d949b, shell2: 0x62696f, accent2: 0x7a4a34, seat: 0xd9532a, blanket: 0x7a4438, aisles: {melt_hall: [[-44, -15.6, 27, -13.2], [20.8, -48, 23.2, -21]]},
    wash: 0.62, rooms: {melt_hall: {level: 0.3, amb: 0.26, colors: {wall: 0x8f959b, wall2: 0x6f767c, floor: 0x4b5055}, extra: heat([[[-30, 2.4, -31.5], 9, 22], [[-4, 2.4, -31.5], 9, 22], [[-30, 2.6, -25], 3.2, 12], [[-4, 2.6, -25], 3.2, 12], [[-24, 1.8, -18.3], 3, 10], [[-16, 1.8, -18.3], 2.8, 10], [[-8, 1.8, -18.3], 2.3, 10], [[0, 1.8, -18.3], 1.7, 9]])}}},
  works: {accent: 0xf0a52a, second: 0xf2c230, shell: 0xa2a9b0, accent2: 0x3d5a72, rack: 0x3d5a72, seat: 0x3d5a72, blanket: 0x4e6377, wash: 0.55, aisles: {machine_hall: [[-20, -22.6, 33.4, -20.6], [-5, -42.4, 33.4, -40.4]]}, rooms: {machine_hall: {level: 0.46}, fitters: {level: 0.62}}},
  farm: {accent: 0x5fa84a, second: 0xf2c230, shell: 0xb1b8ae, shell2: 0x848d84, trim: 0x2c352f, seat: 0x5fa84a, blanket: 0x6a8f5a, lamp: [1, 0.94, 0.82], accent2: 0x3f9fd0, wash: 0.55, roomKinds: {vault: {skip: true, level: 0.62, amb: 0.42, lamps: grow, ao: 0.1, sun: true}}},
  settlement: {accent: 0xe8752a, second: 0xf2c230, shell: 0xb7aa94, shell2: 0x8d8372, pool: 0.34},
  outpost: {accent: 0xe8752a, second: 0xf2c230, shell: 0xb7aa94, shell2: 0x8d8372},
};

/** A path for feet: a green strip with a white edge. */
const walk = (B, pts) => { for (let i = 0; i + 1 < pts.length; i++) { const [a, b] = [pts[i], pts[i + 1]], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, n = [-(b[1] - a[1]) / L * 0.88, (b[0] - a[0]) / L * 0.88]; line(B, a, b, 1.6, 0x3f7a4e); for (const q of [-1, 1]) line(B, [a[0] + n[0] * q, a[1] + n[1] * q], [b[0] + n[0] * q, b[1] + n[1] * q], 0.1, 0xe8e8e4); } };
const dress = Object.fromEntries(['hub', 'icework', 'smelter', 'works', 'farm'].map((id) => [id, (B) => { B.K.out('out'); marks(B); for (const w of B.T.walks ?? []) walk(B, w); }]));
dress['settlement:yard'] = dress['outpost:yard'] = marks;

register({styles, decor, themes, dress, after(B) { sow(B); robots(B); }});
