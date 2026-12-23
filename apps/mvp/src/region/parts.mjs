// Furniture, docks, stores, signs: how a solid of mvp-region-places.json looks
// by its `style`, and a decor entry by its `kind`. Every function gets the
// place (Look, pieces.mjs), the entry and the kit; the light of the room the
// thing stands in is already set.
import * as THREE from 'three';
import {isPile} from './net/pile.mjs';
import {register, PAT, GOOD, GOOD_RU, YARD_Y, Kit, placeMaterial, lerp, rng, mix, hash, hexOf} from './pieces.mjs';

const RAD = Math.PI / 180;

/** The frame of a solid that has a front: u to the right of one who looks out of it, v out of it (0 the middle). */
export function turned(B, s, yaw = s.yaw ?? 180) {
  const K = B.K, a = yaw * RAD, f = [-Math.round(Math.sin(a)), -Math.round(Math.cos(a))], r = [-f[1], f[0]];
  const cx = (s.min[0] + s.max[0]) / 2, cz = (s.min[2] + s.max[2]) / 2, along = Math.abs(f[1]) > 0.5;
  const W = along ? s.max[0] - s.min[0] : s.max[2] - s.min[2], D = along ? s.max[2] - s.min[2] : s.max[0] - s.min[0];
  const at = (u, y, v) => [cx + r[0] * u + f[0] * v, y, cz + r[1] * u + f[1] * v];
  return {W, D, y0: s.min[1], y1: s.max[1], h: s.max[1] - s.min[1], f: [f[0], 0, f[1]], r: [r[0], 0, r[1]], at, yaw: a, K,
    box: (u0, a0, v0, u1, a1, v1, o) => K.box(at(u0, a0, v0), at(u1, a1, v1), {faces: 'NSEWTB', ...o})};
}
const floorOf = (B, s) => (s.min[1] < 0.02 && !B.room ? YARD_Y : s.min[1]);
/** The soft shadow under a solid. */
export const shade = (B, s, w = 0.35, k = 0.5) => { if (s.min[1] < (B.room ? B.room.min[1] + 0.3 : 0.3)) B.K.foot(s.min[0], s.min[2], s.max[0], s.max[2], B.room ? B.room.min[1] : s.min[1] > 0.1 ? s.min[1] : YARD_Y, w, k); };
/** A plain good box: body, a darker foot, a cap. */
export function cabinet(B, s, {c, p = PAT.panel, q = 1, foot = 0.08} = {}) {
  const {K, T} = B;
  K.set({c: T.trim, r: 0.7}).box([s.min[0] + 0.03, s.min[1], s.min[2] + 0.03], [s.max[0] - 0.03, s.min[1] + foot, s.max[2] - 0.03]);
  K.set({c: c ?? T.shell, r: 0.45, m: 0.15, p, q}).box([s.min[0], s.min[1] + foot, s.min[2]], s.max, {bevel: 0.03});
  shade(B, s);
}
/** A mesh of its own that moves: draw it round its own zero with `fn(k)`; → the Mesh. `lit`: a light function or a level. */
export function mover(B, name, fn, {lit = 0.3, parent = B.group, noCast = false, inside = false} = {}) {
  const k = new Kit(`${B.id}:${name}`, B.T), g = new THREE.Group();
  const light = typeof lit === 'function' ? lit : (x, y, z, nx, ny, nz, o) => { const v = lit * (0.82 + 0.25 * ny); o[0] = v; o[1] = v * 0.97; o[2] = v * 0.92; o[3] = 0.8; };
  k.fn = light; k.chunk = 'm'; k.inside = inside ? 1 : 0; k.in(light, 'm'); k.inside = inside ? 1 : 0;
  fn(k); k.build(g);
  const m = g.children[0]; g.remove(m);
  m.name = `${B.id}:${name}`; m.matrixAutoUpdate = true; m.userData.keep = true; if (noCast) m.userData.noCast = true;
  parent.add(m);
  (B.parts ??= {})[name] = m;
  return m;
}
/** The same mesh many times: → InstancedMesh with `n` places. */
export function many(B, name, n, fn, o = {}) {
  const m = mover(B, name, fn, o);
  const i = new THREE.InstancedMesh(m.geometry, m.material, n); i.name = m.name; i.frustumCulled = false; i.userData = {...m.userData};
  m.parent.add(i); m.parent.remove(m); B.parts[name] = i;
  return i;
}

const legs = (F, w, d, y0, y1, t = 0.05) => { for (const a of [-1, 1]) for (const b of [-1, 1]) F.box(a * w - t / 2, y0, b * d - t / 2, a * w + t / 2, y1, b * d + t / 2, {faces: 'NSEW'}); };

const styles = {
  glass(B, s) { B.pane(s); },
  // ----- seats, tables, beds
  chair(B, s, K) {
    const F = turned(B, s), y = s.max[1], T = B.T;
    K.set({c: T.trim, r: 0.5, m: 0.4}); legs(F, 0.17, 0.16, s.min[1], y - 0.05, 0.03);
    K.set({c: T.seat ?? T.accent, r: 0.55}); F.box(-0.21, y - 0.05, -0.2, 0.21, y, 0.2, {bevel: 0.018});
    F.box(-0.2, y + 0.14, -0.225, 0.2, y + 0.46, -0.185, {bevel: 0.016});
    K.set({c: T.trim, r: 0.5, m: 0.4}); for (const a of [-1, 1]) F.box(a * 0.17 - 0.014, y - 0.02, -0.235, a * 0.17 + 0.014, y + 0.42, -0.215, {faces: 'NSEWT'});
    K.foot(s.min[0] + 0.06, s.min[2] + 0.06, s.max[0] - 0.06, s.max[2] - 0.06, s.min[1], 0.18, 0.38);
  },
  bench(B, s, K) {
    const T = B.T, one = s.max[0] - s.min[0] < 0.6 && s.max[2] - s.min[2] < 0.6, F = turned(B, s, s.yaw ?? (s.max[0] - s.min[0] > s.max[2] - s.min[2] ? 180 : 90)), w = (one ? 0.98 : F.W) / 2, y = s.max[1];
    K.set({c: T.trim, r: 0.5, m: 0.4}); for (const u of [-w + 0.12, w - 0.12]) F.box(u - 0.04, s.min[1], -0.17, u + 0.04, y - 0.05, 0.17, {bevel: 0.01});
    K.set({c: T.seat ?? T.accent, r: 0.5}); F.box(-w, y - 0.06, -0.22, w, y, 0.2, {bevel: 0.02});
    K.foot(...F.at(-w, 0, -0.2).filter((_, i) => i !== 1), ...F.at(w, 0, 0.2).filter((_, i) => i !== 1), s.min[1], 0.2, 0.35);
  },
  operator(B, s, K) {
    const F = turned(B, s), y = s.max[1], T = B.T, [x, , z] = F.at(0, 0, 0);
    K.set({c: T.trim, r: 0.4, m: 0.6}); K.cyl([x, s.min[1] + 0.06, z], [x, y - 0.06, z], 0.035, 0.035, 10); for (let i = 0; i < 5; i++) { const a = i * 1.2566; K.slab([x + Math.cos(a) * 0.14, s.min[1] + 0.05, z + Math.sin(a) * 0.14], [0.28, 0.03, 0.05], {yaw: -a}); }
    K.set({c: T.dark, r: 0.75}); F.box(-0.24, y - 0.06, -0.22, 0.24, y + 0.01, 0.22, {bevel: 0.025}); F.box(-0.22, y + 0.12, -0.27, 0.22, y + 0.78, -0.2, {bevel: 0.025});
    K.set({c: T.accent, r: 0.6}); F.box(-0.13, y + 0.8, -0.265, 0.13, y + 0.96, -0.205, {bevel: 0.02});
    K.set({c: T.trim, r: 0.5, m: 0.4}); for (const a of [-1, 1]) { F.box(a * 0.27 - 0.03, y + 0.2, -0.16, a * 0.27 + 0.03, y + 0.23, 0.14, {bevel: 0.01}); F.box(a * 0.27 - 0.015, y - 0.02, -0.06, a * 0.27 + 0.015, y + 0.2, -0.02); }
    K.foot(s.min[0], s.min[2], s.max[0], s.max[2], s.min[1], 0.2, 0.4);
  },
  stool(B, s, K) {
    const x = (s.min[0] + s.max[0]) / 2, z = (s.min[2] + s.max[2]) / 2, y0 = s.min[1], y = s.max[1], T = B.T;
    K.set({c: T.trim, r: 0.45, m: 0.5}).cyl([x, y0, z], [x, y0 + 0.03, z], 0.2, 0.18, 18); K.cyl([x, y0 + 0.03, z], [x, y - 0.05, z], 0.03, 0.03, 10); K.set({c: T.accent, r: 0.6}).cyl([x, y - 0.06, z], [x, y, z], 0.19, 0.185, 20);
    K.foot(x - 0.16, z - 0.16, x + 0.16, z + 0.16, y0, 0.18, 0.4);
  },
  table(B, s, K) {
    const T = B.T, y = s.max[1], w = s.max[0] - s.min[0], d = s.max[2] - s.min[2], cx = (s.min[0] + s.max[0]) / 2, cz = (s.min[2] + s.max[2]) / 2, long = w > d;
    K.set({c: T.top ?? 0xb7ada0, r: 0.38}).box([s.min[0], y - 0.045, s.min[2]], [s.max[0], y, s.max[2]], {bevel: 0.012, faces: 'NSEWTB', step: 0.8});
    K.set({c: T.trim, r: 0.5, m: 0.4});
    for (const a of [-1, 1]) { const m = (long ? w : d) / 2 - 0.22, p = long ? [cx + a * m, cz] : [cx, cz + a * m], h = (long ? d : w) / 2 - 0.12; const bx = (u, v0, v1, y0, y1, t) => (long ? K.box([p[0] - t, y0, p[1] + v0], [p[0] + t, y1, p[1] + v1], {bevel: 0.006}) : K.box([p[0] + v0, y0, p[1] - t], [p[0] + v1, y1, p[1] + t], {bevel: 0.006})); bx(0, -h, h, s.min[1], s.min[1] + 0.04, 0.03); bx(0, -h, h, y - 0.09, y - 0.045, 0.02); bx(0, -0.05, 0.05, s.min[1], y - 0.05, 0.028); }
    K.foot(s.min[0] + 0.15, s.min[2] + 0.1, s.max[0] - 0.15, s.max[2] - 0.1, s.min[1], 0.3, 0.32);
  },
  steel(B, s, K) {
    const T = B.T, y = s.max[1], a = s.min, b = s.max;
    K.set({c: 0xa9b1b8, r: 0.3, m: 0.75, p: PAT.brushed}).box([a[0], y - 0.05, a[2]], [b[0], y, b[2]], {bevel: 0.012, faces: 'NSEWTB', step: 0.8}); K.box([a[0] + 0.06, a[1] + 0.22, a[2] + 0.06], [b[0] - 0.06, a[1] + 0.25, b[2] - 0.06], {faces: 'NSEWTB'});
    K.set({c: T.trim, r: 0.5, m: 0.4}); for (const x of [a[0] + 0.06, b[0] - 0.06]) for (const z of [a[2] + 0.06, b[2] - 0.06]) K.box([x - 0.03, a[1], z - 0.03], [x + 0.03, y - 0.05, z + 0.03]);
    // Totes on the lower shelf: a rim, a grip and a label at each end.
    const room = b[0] - a[0] - 0.3, deep = Math.min(0.56, b[2] - a[2] - 0.2), z0 = (a[2] + b[2] - deep) / 2, z1 = z0 + deep, q = a[1] + 0.25;
    for (let i = 0, n = Math.max(1, Math.min(2, Math.floor(room / 0.62))); i < n; i++) {
      const x0 = a[0] + 0.15 + i * 0.48, x1 = x0 + Math.min(0.42, room), c = i ? T.second : T.accent;
      K.set({c, r: 0.55}).box([x0, q, z0], [x1, q + 0.23, z1], {bevel: 0.025}); K.set({c: mix(c, 0x14181b, 0.3), r: 0.5}).box([x0 - 0.014, q + 0.215, z0 - 0.014], [x1 + 0.014, q + 0.255, z1 + 0.014], {bevel: 0.01});
      for (const [e, z] of [[-1, z0], [1, z1]]) { K.set({c: T.dark, r: 0.8}).box([(x0 + x1) / 2 - 0.07, q + 0.145, Math.min(z, z + e * 0.004)], [(x0 + x1) / 2 + 0.07, q + 0.18, Math.max(z, z + e * 0.004)]); K.set({c: 0xe6e9ea, r: 0.7}).box([(x0 + x1) / 2 - 0.09, q + 0.045, Math.min(z, z + e * 0.004)], [(x0 + x1) / 2 + 0.09, q + 0.115, Math.max(z, z + e * 0.004)]); }
    }
    shade(B, s, 0.3, 0.35);
  },
  counter(B, s, K) {
    const T = B.T, [x0, y0, z0] = s.min, [x1, y1, z1] = s.max, alongX = x1 - x0 > z1 - z0, L = alongX ? x1 - x0 : z1 - z0;
    K.set({c: T.trim, r: 0.7}).box([x0 + 0.05, y0, z0 + 0.05], [x1 - 0.05, y0 + 0.1, z1 - 0.05]);
    K.set({c: T.shell, r: 0.42, m: 0.1, p: PAT.panel, q: 3}).box([x0 + 0.02, y0 + 0.1, z0 + 0.02], [x1 - 0.02, y1 - 0.05, z1 - 0.02], {step: 1.2});
    K.set({c: T.accent, r: 0.45}).box([x0 + 0.005, y1 - 0.13, z0 + 0.005], [x1 - 0.005, y1 - 0.09, z1 - 0.005]);
    K.set({c: 0xa9b1b8, r: 0.28, m: 0.75, p: PAT.brushed}).box([x0, y1 - 0.05, z0], [x1, y1, z1], {bevel: 0.012, step: 1});
    if (L > 5) {
      // A canteen's serving line: trays of food under warm lamps, a glass before them.
      const n = Math.floor(L / 1.1), at = (t, v, y) => (alongX ? [x0 + t, y, lerp(z0, z1, v)] : [lerp(x0, x1, v), y, z0 + t]);
      const FOOD = [0xb5562c, 0xd2a54a, 0x6f9a3c, 0xe0d2b4, 0x8c3b22, 0xc98a3a];
      for (let i = 0; i < n; i++) { const c = (i + 0.5) * L / n; K.set({c: 0x8d959c, r: 0.3, m: 0.8}).box(at(c - 0.42, 0.2, y1), at(c + 0.42, 0.8, y1 + 0.03), {bevel: 0.01}); K.set({c: FOOD[i % FOOD.length], r: 0.7, p: PAT.gravel}).box(at(c - 0.37, 0.26, y1 + 0.03), at(c + 0.37, 0.74, y1 + 0.045)); }
      K.set({c: T.trim, r: 0.4, m: 0.6}); for (const t of [0.1, L / 2, L - 0.1]) K.box(at(t - 0.02, 0.86, y1), at(t + 0.02, 0.9, y1 + 0.62)); K.box(at(0.04, 0.3, y1 + 0.6), at(L - 0.04, 0.92, y1 + 0.66), {bevel: 0.015, faces: 'NSEWTB'});
      K.set({c: 0xffc27a, g: 2.4}).box(at(0.2, 0.42, y1 + 0.585), at(L - 0.2, 0.6, y1 + 0.6), {faces: 'NSEWB'});
      K.set({c: 0x9fc4d4, r: 0.05}); const g0 = at(0.1, 0.93, y1 + 0.12), g1 = at(L - 0.1, 0.93, y1 + 0.58);
      K.quad(alongX ? [g0, [g1[0], g0[1], g0[2]], g1, [g0[0], g1[1], g0[2]]] : [g0, [g0[0], g0[1], g1[2]], g1, [g0[0], g1[1], g0[2]]], alongX ? [0, 0, 1] : [1, 0, 0], null, {kind: 'glass'});
    }
    shade(B, s);
  },
  bed(B, s, K) {
    const F = turned(B, s), T = B.T, w = F.W / 2, d = F.D / 2, y0 = s.min[1], y = s.max[1];
    K.set({c: T.trim, r: 0.5, m: 0.4}); F.box(-w, y0 + 0.16, -d, w, y0 + 0.3, d, {bevel: 0.015}); for (const a of [-1, 1]) for (const b of [-1, 1]) F.box(a * (w - 0.05) - 0.03, y0, b * (d - 0.06) - 0.03, a * (w - 0.05) + 0.03, y0 + 0.16, b * (d - 0.06) + 0.03);
    F.box(-w, y0 + 0.3, d - 0.05, w, y0 + 1.0, d, {bevel: 0.015});
    K.set({c: 0xc9c5bb, r: 0.95}); F.box(-w + 0.03, y0 + 0.3, -d + 0.03, w - 0.03, y - 0.03, d - 0.06, {bevel: 0.05});
    K.set({c: T.blanket ?? 0x5b7484, r: 0.98}); F.box(-w + 0.01, y0 + 0.32, -d + 0.01, w - 0.01, y, d * 0.38, {bevel: 0.05}); K.set({c: 0xe4e2dc, r: 0.95}); F.box(-w + 0.01, y - 0.04, d * 0.38, w - 0.01, y + 0.012, d * 0.5, {bevel: 0.02});
    K.set({c: 0xe4e2dc, r: 0.95}); F.box(-w + 0.17, y - 0.03, d - 0.52, w - 0.17, y + 0.09, d - 0.1, {bevel: 0.05});
    shade(B, s, 0.3, 0.4);
  },
  // ----- stores
  shelf(B, s, K) {
    const F = turned(B, s), T = B.T, w = F.W / 2, d = F.D / 2, y0 = s.min[1], y = s.max[1], top = y0 + (s.top ?? 2), low = top - y0 < 0.9, R = rng(Math.round(s.min[0] * 71 + s.min[2] * 37)); // a low one: what lies on it is its top
    K.set({c: T.trim, r: 0.45, m: 0.45}); const n = Math.max(1, Math.round(F.W / 1.6));
    for (let i = 0; i <= n; i++) for (const v of [-d + 0.025, d - 0.025]) { const u = lerp(-w + 0.025, w - 0.025, i / n); F.box(u - 0.022, y0, v - 0.022, u + 0.022, top, v + 0.022, {faces: 'NSEWT'}); }
    K.set({c: T.shell2, r: 0.6, m: 0.2}); F.box(-w, y0 + 0.1, -d + 0.005, w, top - 0.02, -d + 0.02);
    for (const [q, c] of low ? [[y0 + 0.1, T.steel], [y, T.steel]] : [[y0 + 0.12, T.steel], [y0 + 0.58, T.steel], [y, T.steel], [top, T.steel]]) { K.set({c, r: 0.4, m: 0.5}); F.box(-w, q - 0.035, -d, w, q, d, {bevel: 0.008, step: 0.8}); K.set({c: T.accent, r: 0.45}); F.box(-w, q - 0.03, d, w, q - 0.006, d + 0.006); }
    for (const [q, hh] of low ? [[y0 + 0.1, y - y0 - 0.17]] : [[y0 + 0.12, 0.3], [y0 + 0.58, 0.3], [top, 0.28]]) for (let u = -w + 0.08; u < w - 0.4;) {
      const bw = 0.32 + R() * 0.24; if (u + bw > w - 0.05) break;
      if (R() > 0.24) { K.set({c: [T.accent, T.second, T.shell2, 0x4b7f94, T.steel][Math.floor(R() * 5)], r: 0.55}); F.box(u, q, -d + 0.05, u + bw - 0.04, q + hh * (0.7 + R() * 0.3), d - 0.05, {bevel: 0.012, faces: 'NSEWT'}); K.set({c: 0xe6e6e0, r: 0.8}); F.box(u + bw * 0.25, q + 0.07, d - 0.05, u + bw * 0.62, q + 0.14, d - 0.045); }
      u += bw;
    }
    shade(B, s, 0.3, 0.45);
  },
  locker(B, s, K) {
    // A carcass with a shelf and a rail; its door is drawn by the part that opens it.
    const F = turned(B, s), T = B.T, w = F.W / 2, d = F.D / 2, y0 = s.min[1], y = s.max[1], t = 0.025;
    K.set({c: T.shell2, r: 0.5, m: 0.25}); F.box(-w, y0, -d, -w + t, y, d); F.box(w - t, y0, -d, w, y, d); F.box(-w, y - t, -d, w, y, d); F.box(-w, y0, -d, w, y0 + 0.08, d); F.box(-w, y0, -d, w, y, -d + 0.015);
    K.set({c: T.trim, r: 0.6}); F.box(-w + t, y0 + 1.56, -d + 0.02, w - t, y0 + 1.58, d - 0.05); F.box(-w + t, y0 + 1.46, -0.015, w - t, y0 + 1.48, 0.015);
    shade(B, s, 0.25, 0.4);
  },
  cabinet(B, s, K) {
    const T = B.T, [x0, y0, z0] = s.min, [x1, y1, z1] = s.max;
    K.set({c: T.trim, r: 0.45, m: 0.35, p: PAT.louvre, q: 0}).box(s.min, s.max, {bevel: 0.02});
    const along = x1 - x0 > z1 - z0, L = along ? x1 - x0 : z1 - z0, R = rng(Math.round(x0 * 13 + z0 * 7));
    K.set({c: 0x54e0a0, g: 1.6}); for (let u = 0.15; u < L - 0.1; u += 0.32) for (let q = y0 + 0.3; q < y1 - 0.2; q += 0.21) if (R() > 0.45) { const p = along ? [x0 + u, q, z1] : [x1, q, z0 + u], e = along ? [0.05, 0.02, 0.012] : [0.012, 0.02, 0.05]; K.box(p, p.map((v, i) => v + e[i])); }
    shade(B, s);
  },
  crate(B, s, K) {
    if (isPile(s)) return shade(B, s, 0.4, 0.55); // the containers themselves: net/piles.mjs
    const n = s.n ?? 1, h = (s.max[1] - s.min[1]) / n, c = GOOD[s.good] ?? B.T.accent;
    for (let i = 0; i < n; i++) { const a = [s.min[0] + 0.01, s.min[1] + i * h + 0.01, s.min[2] + 0.01], b = [s.max[0] - 0.01, s.min[1] + (i + 1) * h - 0.015, s.max[2] - 0.01]; K.set({c, r: 0.55, m: 0.08, p: PAT.crate, q: 0}).box(a, b, {bevel: 0.022}); }
    shade(B, s, 0.4, 0.55);
  },
  container(B, s, K) {
    const n = s.n ?? 1, h = (s.max[1] - s.min[1]) / n, R = rng(Math.round(s.min[0] * 3 + s.min[2] * 11)), [x0, , z0] = s.min, [x1, , z1] = s.max;
    for (let i = 0; i < n; i++) {
      const y0 = s.min[1] + i * h + (i ? 0 : YARD_Y), y1 = s.min[1] + (i + 1) * h - 0.03, c = mix(GOOD[s.good] ?? B.T.accent, [0x8f979e, 0x3f5d78, 0xa85a30, 0x5f7a58][Math.floor(R() * 4)], 0.55);
      K.set({c, r: 0.55, m: 0.15, p: PAT.container}).box([x0 + 0.03, y0, z0 + 0.03], [x1 - 0.03, y1, z1 - 0.03], {step: 3});
      K.set({c: mix(c, 0x000000, 0.35), r: 0.5, m: 0.3}); for (const x of [x0, x1 - 0.16]) for (const z of [z0, z1 - 0.16]) K.box([x, y0, z], [x + 0.16, y1 + 0.02, z + 0.16], {faces: 'NSEW'});
      // The doors at one end, the good's name on the side.
      const e = R() > 0.5 ? 1 : -1, x = e > 0 ? x1 : x0; K.set({c: mix(c, 0xffffff, 0.12), r: 0.5, m: 0.2}); for (const q of [-1, 1]) K.box([x - 0.02, y0 + 0.12, (z0 + z1) / 2 + q * 0.04], [x + e * 0.02, y1 - 0.12, (z0 + z1) / 2 + q * 1.05], {bevel: 0.01});
      K.set({c: 0x9aa2a8, r: 0.35, m: 0.7}); for (const q of [-0.7, -0.3, 0.3, 0.7]) K.box([x + e * 0.02, y0 + 0.1, (z0 + z1) / 2 + q - 0.02], [x + e * 0.05, y1 - 0.1, (z0 + z1) / 2 + q + 0.02]);
      if (R() > 0.35) for (const f of ['S', 'N']) K.word(GOOD_RU[s.good] ?? 'ГРУЗ', {pos: [(x0 + x1) / 2 - (f === 'S' ? 1.5 : -1.5), y1 - 0.62, f === 'S' ? z1 - 0.02 : z0 + 0.02], facing: f, h: 0.62, w: 2.6, color: '#e9ecee'});
    }
    K.foot(x0, z0, x1, z1, YARD_Y, 0.5, 0.55);
  },
  rack(B, s, K) {
    const T = B.T, x = s.along === 'x', a0 = x ? s.min[0] : s.min[2], a1 = x ? s.max[0] : s.max[2], d0 = x ? s.min[2] : s.min[0], d1 = x ? s.max[2] : s.max[0], y0 = s.min[1], H = s.max[1] - y0, L = a1 - a0;
    const n = Math.max(1, Math.round(L / (s.bay ?? 2.7))), bay = L / n, lv = s.levels ?? 3, lh = (H - 0.2) / lv, R = rng((s.seed ?? 1) * 7919);
    const bx = (u0, q0, v0, u1, q1, v1, o) => K.box(x ? [u0, q0, v0] : [v0, q0, u0], x ? [u1, q1, v1] : [v1, q1, u1], o);
    // Frames of the rack, beams, a guard at the foot of each end.
    K.set({c: T.rack ?? 0x2f5f86, r: 0.45, m: 0.3});
    for (let i = 0; i <= n; i++) { const u = lerp(a0 + 0.06, a1 - 0.06, i / n); for (const v of [d0 + 0.05, d1 - 0.05]) bx(u - 0.05, y0, v - 0.05, u + 0.05, y0 + H, v + 0.05, {faces: 'NSEWT', step: 4}); for (let q = 1; q < lv * 2; q += 2) bx(u - 0.02, y0 + q * lh / 2, d0 + 0.1, u + 0.02, y0 + q * lh / 2 + 0.05, d1 - 0.1); }
    K.set({c: T.accent, r: 0.45, m: 0.2});
    for (let l = 0; l <= lv; l++) { const q = y0 + 0.12 + l * lh; if (l === lv) break; for (const v of [d0 + 0.03, d1 - 0.09]) bx(a0 + 0.1, q - 0.1, v, a1 - 0.1, q, v + 0.06, {faces: 'NSEWTB', step: 4}); }
    K.set({c: T.second, r: 0.5, p: PAT.hazard}); for (const u of [a0 - 0.12, a1 + 0.02]) bx(u, y0, d0, u + 0.1, y0 + 0.42, d1);
    const goods = Object.keys(GOOD).slice(0, 14), deep = Math.max(1, Math.floor((d1 - d0) / 1.15));
    for (let l = 0; l < lv; l++) for (let i = 0; i < n; i++) {
      if (R() < 0.12) continue;
      const g = goods[Math.floor(R() * goods.length)], q = y0 + 0.12 + l * lh, w = (bay - 0.3) / 2;
      for (let j = 0; j < 2; j++) for (let k = 0; k < deep; k++) {
        if (R() < 0.14) continue;
        const u = a0 + i * bay + 0.15 + j * w, dd = (d1 - d0 - 0.14) / deep, v = d0 + 0.07 + k * dd, hh = Math.min(lh - 0.34, (0.55 + R() * 0.4) * Math.min(1.5, lh - 0.3));
        K.set({c: mix(GOOD[g], 0x8a9098, 0.18), r: 0.6, m: 0.06, p: PAT.crate, q: R() > 0.5 ? 0 : 1}); bx(u + 0.04, q, v + 0.03, u + w - 0.04, q + hh, v + dd - 0.03);
      }
    }
    if (H > 3) K.foot(s.min[0], s.min[2], s.max[0], s.max[2], B.room ? B.room.min[1] : YARD_Y, 0.6, 0.5);
    if (s.mark) for (const q of [-1, 1]) {
      // Its number over each end.
      const u = q < 0 ? a0 : a1, m = (d0 + d1) / 2, f = x ? [q, 0, 0] : [0, 0, q], y = Math.min(y0 + 4.4, y0 + H - 0.7);
      K.set({c: T.second, r: 0.45, m: 0.1}); bx(u + (q < 0 ? -0.05 : 0), y - 0.55, m - 0.75, u + (q < 0 ? 0 : 0.05), y + 0.55, m + 0.75, {bevel: 0.02, faces: 'NSEWTB'});
      const p = x ? [u + q * 0.05, y, m] : [m, y, u + q * 0.05]; K.word(s.mark, {pos: p, facing: f, h: 1.15, color: '#1b1f23', px: 128});
    }
  },
  // ----- small machines on the walls and in the yard
  dispenser(B, s, K) {
    const F = turned(B, s), T = B.T, w = F.W / 2, d = F.D / 2, y0 = s.min[1], y = s.max[1];
    K.set({c: T.trim, r: 0.6}); F.box(-w + 0.02, y0, -d, w - 0.02, y0 + 0.08, d - 0.03);
    K.set({c: T.shell, r: 0.4, m: 0.12}); F.box(-w, y0 + 0.08, -d, w, y0 + 0.9, d, {bevel: 0.02}); F.box(-w, y0 + 0.9, -d, -w + 0.07, y, d, {bevel: 0.01}); F.box(w - 0.07, y0 + 0.9, -d, w, y, d, {bevel: 0.01}); F.box(-w, y0 + 1.36, -d, w, y, d, {bevel: 0.02});
    K.set({c: 0x1c3a48, r: 0.35}); F.box(-w + 0.07, y0 + 0.9, -d, w - 0.07, y0 + 1.36, -d + 0.05); K.set({c: T.steel, r: 0.3, m: 0.8, p: PAT.grate}); F.box(-w + 0.07, y0 + 0.89, -d + 0.05, w - 0.07, y0 + 0.905, d - 0.02);
    K.set({c: T.steel, r: 0.25, m: 0.9}); F.box(-0.025, y0 + 1.24, -d + 0.05, 0.025, y0 + 1.36, -0.02); K.set({c: 0x54c8ff, g: 1.8}); F.box(-w + 0.09, y0 + 1.345, -d + 0.06, w - 0.09, y0 + 1.36, -d + 0.08);
    K.word('ВОДА', {pos: F.at(0, y0 + 1.455, d), facing: F.f, h: 0.13, color: '#eaf7ff', glow: 0.7});
    shade(B, s, 0.25, 0.4);
  },
  charger(B, s, K) {
    const F = turned(B, s), T = B.T, w = F.W / 2, d = F.D / 2, y0 = floorOf(B, s), y = s.max[1], C = 0x39d98a;
    K.set({c: T.trim, r: 0.6}); F.box(-w, y0, -d, w, 0.14, d, {bevel: 0.02}); K.set({c: T.shell, r: 0.4, m: 0.15}); F.box(-w + 0.06, 0.14, -d + 0.1, w - 0.06, y, d - 0.1, {bevel: 0.04});
    K.set({c: T.dark, r: 0.2}); F.box(-w + 0.13, y - 0.55, d - 0.1, w - 0.13, y - 0.16, d - 0.085); K.set({c: C, g: 1.3}); F.box(-w + 0.17, y - 0.42, d - 0.085, w * 0.45, y - 0.36, d - 0.08); F.box(-w + 0.17, y - 0.3, d - 0.085, w * 0.1, y - 0.26, d - 0.08);
    K.set({c: C, g: 1.7}); for (const a of [-1, 1]) F.box(a * (w - 0.06) - 0.012, 0.3, -0.02, a * (w - 0.06) + 0.012, y - 0.1, 0.02);
    K.set({c: T.dark, r: 0.8}); const p = (u, q, v) => F.at(u, q, v); K.tube([p(0.12, 0.95, d - 0.08), p(0.2, 0.55, d + 0.05), p(0.05, 0.32, d + 0.1), p(-0.14, 0.55, d + 0.05), p(-0.12, 0.95, d - 0.08)], 0.022, 8);
    K.word('ЗАРЯД', {pos: F.at(0, 0.62, d - 0.1), facing: F.f, h: 0.16, color: '#ffffff'});
    K.foot(s.min[0], s.min[2], s.max[0], s.max[2], YARD_Y, 0.35, 0.5);
  },
  post(B, s, K) {
    // The loader's desk: a pedestal with a leaning head; the panel on it belongs to the part.
    const F = turned(B, s), T = B.T, w = F.W / 2, d = F.D / 2, y0 = floorOf(B, s), y = s.max[1];
    K.set({c: T.second, r: 0.5, p: PAT.hazard}); F.box(-w, y0, -d, w, y0 + 0.12, d, {bevel: 0.015}); K.set({c: T.shell2, r: 0.45, m: 0.25}); F.box(-w * 0.55, y0 + 0.12, -d * 0.55, w * 0.55, y - 0.2, d * 0.45, {bevel: 0.03});
    K.set({c: T.trim, r: 0.45, m: 0.3}); F.box(-w, y - 0.22, -d, w, y - 0.06, d, {bevel: 0.03}); K.set({c: T.accent, g: 1.2}); F.box(-w + 0.05, y - 0.15, d, w - 0.05, y - 0.13, d + 0.008);
    K.set({c: T.dark, r: 0.25}); F.box(-w + 0.05, y - 0.06, -d + 0.05, w - 0.05, y - 0.045, d - 0.05);
    K.foot(s.min[0], s.min[2], s.max[0], s.max[2], y0, 0.25, 0.45);
  },
  desk(B, s, K) {
    if (!s.yaw && s.kind === 'table') return styles.table(B, s, K);
    const F = turned(B, s), T = B.T, w = F.W / 2, d = F.D / 2, y0 = s.min[1], y = s.max[1];
    K.set({c: T.trim, r: 0.65}); F.box(-w + 0.04, y0, -d + 0.05, w - 0.04, y0 + 0.1, d - 0.08); K.set({c: T.shell, r: 0.42, m: 0.15, p: PAT.panel, q: 6}); F.box(-w + 0.02, y0 + 0.1, -d + 0.02, w - 0.02, y - 0.24, d - 0.06, {bevel: 0.02});
    K.set({c: T.trim, r: 0.45, m: 0.3}); F.box(-w, y - 0.24, -d, w, y - 0.12, d - 0.02, {bevel: 0.025});
    K.set({c: T.accent, g: 1.1}); F.box(-w + 0.05, y - 0.19, d - 0.022, w - 0.05, y - 0.17, d - 0.012);
    K.set({c: T.dark, r: 0.3, m: 0.2}); F.box(-w + 0.04, y - 0.12, -d + 0.04, w - 0.04, y - 0.1, d - 0.06); F.box(-w + 0.04, y - 0.1, -d + 0.03, w - 0.04, y - 0.02, -d + 0.12, {bevel: 0.01});
    shade(B, s, 0.3, 0.45);
  },
  console(B, s, K) {
    // A long desk of a control room with screens along its far edge.
    const T = B.T, [x0, y0, z0] = s.min, [x1, y1, z1] = s.max, alongZ = z1 - z0 > x1 - x0, L = alongZ ? z1 - z0 : x1 - x0, far = s.facing === 'E' || s.facing === 'S' ? 1 : -1;
    K.set({c: T.trim, r: 0.6}).box([x0 + 0.05, y0, z0 + 0.05], [x1 - 0.05, y1 - 0.12, z1 - 0.05], {step: 1.4}); K.set({c: T.shell, r: 0.4, m: 0.1}).box([x0, y1 - 0.12, z0], [x1, y1, z1], {bevel: 0.02, step: 1.4});
    const n = s.screens ?? 4, c = alongZ ? (far > 0 ? x1 - 0.22 : x0 + 0.22) : (far > 0 ? z1 - 0.22 : z0 + 0.22);
    for (let i = 0; i < n; i++) {
      const u = (alongZ ? z0 : x0) + L * (i + 0.5) / n, w = Math.min(0.85, L / n * 0.42), p = (a, q, v) => (alongZ ? [v, q, u + a] : [u + a, q, v]);
      K.set({c: T.dark, r: 0.4}).box(p(-w, y1 + 0.1, c), p(w, y1 + 0.62, c + far * 0.05), {bevel: 0.012, faces: 'NSEWTB'}); K.box(p(-0.05, y1, c), p(0.05, y1 + 0.12, c + far * 0.04));
      K.set({c: 0x6fd6ff, g: 0.9, p: PAT.screen, q: i}).quad([p(-w + 0.02, y1 + 0.13, c - far * 0.004), p(w - 0.02, y1 + 0.13, c - far * 0.004), p(w - 0.02, y1 + 0.6, c - far * 0.004), p(-w + 0.02, y1 + 0.6, c - far * 0.004)], alongZ ? [-far, 0, 0] : [0, 0, -far]);
      K.set({c: T.dark, r: 0.5}).box(p(-0.22, y1, c - far * 0.42), p(0.22, y1 + 0.02, c - far * 0.26), {bevel: 0.005});
    }
    shade(B, s);
  },
  booth(B, s, K) {
    const T = B.T, [x0, , z0] = s.min, [x1, y1, z1] = s.max, e = 0.06;
    K.set({c: T.trim, r: 0.7}).box([x0 - 0.1, YARD_Y, z0 - 0.1], [x1 + 0.1, 0.14, z1 + 0.1], {bevel: 0.03}); K.set({c: T.shell, r: 0.45, m: 0.12, p: PAT.panel, q: 1}).box([x0, 0.14, z0], [x1, 1.02, z1], {bevel: 0.03}); K.set({c: T.accent, r: 0.45}).box([x0 - 0.015, 0.86, z0 - 0.015], [x1 + 0.015, 0.96, z1 + 0.015]);
    K.set({c: T.trim, r: 0.45, m: 0.3}); for (const x of [x0 + e, (x0 + x1) / 2, x1 - e]) for (const z of [z0 + e, z1 - e]) K.box([x - e, 1.02, z - e], [x + e, y1 - 0.3, z + e]); for (const x of [x0 + e, x1 - e]) K.box([x - e, 1.02, (z0 + z1) / 2 - e], [x + e, y1 - 0.3, (z0 + z1) / 2 + e]);
    K.set({c: T.shell2, r: 0.5, m: 0.2}).box([x0 - 0.35, y1 - 0.3, z0 - 0.35], [x1 + 0.35, y1, z1 + 0.35], {bevel: 0.06, faces: 'NSEWTB'}); K.set({c: 0xffe9c4, g: 1.9}).box([x0 + 0.4, y1 - 0.33, z0 + 0.4], [x1 - 0.4, y1 - 0.3, z1 - 0.4], {faces: 'NSEWB'});
    K.set({c: 0x3a3f45, r: 0.6}).box([x0 + 0.2, 1.02, z0 + 0.2], [x1 - 0.2, 1.06, z1 - 0.2]); K.set({c: 0x6fd6ff, g: 0.9, p: PAT.screen, q: 2}).slab([(x0 + x1) / 2, 1.34, (z0 + z1) / 2], [0.05, 0.4, 0.9]);
    K.set({c: 0x9fc4d4, r: 0.05}); K.box([x0 + e, 1.02, z0 + e], [x1 - e, y1 - 0.3, z1 - e], {faces: 'NSEW', kind: 'glass'});
    K.foot(x0 - 0.1, z0 - 0.1, x1 + 0.1, z1 + 0.1, YARD_Y, 0.5, 0.5);
  },
  // ----- docks
  kerb(B, s, K) {
    const T = B.T, [x0, , z0] = s.min, [x1, y1, z1] = s.max, along = z1 - z0 > x1 - x0;
    if (Math.min(x1 - x0, z1 - z0) < 0.6) { K.set({c: T.second, r: 0.6, p: PAT.hazard}).box([x0, YARD_Y, z0], s.max, {bevel: 0.03, step: 3}); return; }
    K.set({c: T.second, r: 0.6, p: PAT.hazard}).box([x0, YARD_Y, z0], [x1, y1, z1], {bevel: 0.03, faces: 'NSEW', step: 3}); K.set({c: 0x8b8e90, r: 0.8, p: PAT.pave, q: 1}).box([x0 + 0.03, y1 - 0.01, z0 + 0.03], [x1 - 0.03, y1 + 0.002, z1 - 0.03], {faces: 'T', step: 2});
    K.foot(x0, z0, x1, z1, YARD_Y, 0.25, 0.4);
    // Posts at both ends keep trucks off.
    for (const e of [0, 1]) for (const q of [0.25, 0.75]) { const p = along ? [lerp(x0, x1, q), e ? z1 - 0.3 : z0 + 0.3] : [e ? x1 - 0.3 : x0 + 0.3, lerp(z0, z1, q)]; K.set({c: T.second, r: 0.45, m: 0.1}).cyl([p[0], y1, p[1]], [p[0], y1 + 0.95, p[1]], 0.075, 0.075, 12); K.set({c: T.dark, r: 0.6}).cyl([p[0], y1 + 0.62, p[1]], [p[0], y1 + 0.78, p[1]], 0.078, 0.078, 12, {caps: ''}); B.colliders.push({type: 'box', min: [p[0] - 0.08, 0, p[1] - 0.08], max: [p[0] + 0.08, y1 + 0.95, p[1] + 0.08], id: `${s.id}_post`}); }
  },
  column(B, s, K) {
    const T = B.T, x = (s.min[0] + s.max[0]) / 2, z = (s.min[2] + s.max[2]) / 2, w = (s.max[0] - s.min[0]) / 2, d = (s.max[2] - s.min[2]) / 2, y0 = floorOf(B, s), y1 = s.max[1];
    K.set({c: T.shell2, r: 0.45, m: 0.35}).box([x - w * 0.72, y0, z - d * 0.72], [x + w * 0.72, y1, z + d * 0.72], {bevel: 0.05, step: 2.5});
    if (w > 0.25) { K.set({c: T.trim, r: 0.5, m: 0.3}).box([x - w, y0, z - d], [x + w, y0 + 0.14, z + d], {bevel: 0.03}); K.set({c: T.second, r: 0.55, p: PAT.hazard}).box([x - w * 0.8, y0 + 0.14, z - d * 0.8], [x + w * 0.8, y0 + 1.3, z + d * 0.8], {bevel: 0.05}); K.set({c: T.trim, r: 0.5, m: 0.3}).box([x - w, y1 - 0.3, z - d], [x + w, y1, z + d], {bevel: 0.04, faces: 'NSEWB'}); }
    K.foot(x - w, z - d, x + w, z + d, y0, 0.3, 0.45);
  },
  canopy(B, s, K) {
    const T = B.T, [x0, y0, z0] = s.min, [x1, y1, z1] = s.max, h = y1 - y0;
    // The edge: a belt of the place's colour with a line of light under it; the roof; beams and lamps below.
    K.set({c: T.shell, r: 0.45, m: 0.15, p: PAT.panel, q: 5}).box([x0, y0 + h * 0.18, z0], [x1, y1, z1], {bevel: 0.06, faces: 'NSEWT', step: 4});
    K.set({c: T.accent, r: 0.45}); for (const [a, b] of [[[x0 - 0.02, z0 - 0.02], [x1 + 0.02, z0]], [[x0 - 0.02, z1], [x1 + 0.02, z1 + 0.02]], [[x0 - 0.02, z0], [x0, z1]], [[x1, z0], [x1 + 0.02, z1]]]) K.box([a[0], y0 + h * 0.74, a[1]], [b[0], y0 + h * 0.84, b[1]], {faces: 'NSEWTB'});
    K.set({c: T.line, g: 1.8}); for (const [a, b] of [[[x0 + 0.1, z0 + 0.05], [x1 - 0.1, z0 + 0.13]], [[x0 + 0.1, z1 - 0.13], [x1 - 0.1, z1 - 0.05]], [[x0 + 0.05, z0 + 0.1], [x0 + 0.13, z1 - 0.1]], [[x1 - 0.13, z0 + 0.1], [x1 - 0.05, z1 - 0.1]]]) K.box([a[0], y0 + h * 0.12, a[1]], [b[0], y0 + h * 0.18, b[1]], {faces: 'NSEWB'});
    K.set({c: T.wall2, r: 0.7, m: 0.1, p: PAT.rib, q: 1}).grid('y', -1, y0 + h * 0.18, [x0, lerp(x0, x1, 0.25), lerp(x0, x1, 0.5), lerp(x0, x1, 0.75), x1], [z0, lerp(z0, z1, 0.5), z1]);
    const along = x1 - x0 > z1 - z0, L = along ? x1 - x0 : z1 - z0, n = Math.max(1, Math.round(L / 6));
    K.set({c: T.trim, r: 0.5, m: 0.35}); for (let i = 0; i <= n; i++) { const u = lerp(along ? x0 + 0.3 : z0 + 0.3, along ? x1 - 0.3 : z1 - 0.3, i / n); K.box(along ? [u - 0.12, y0 - 0.02, z0 + 0.3] : [x0 + 0.3, y0 - 0.02, u - 0.12], along ? [u + 0.12, y0 + h * 0.18, z1 - 0.3] : [x1 - 0.3, y0 + h * 0.18, u + 0.12], {faces: 'NSEWB', step: 5}); }
    for (const [x, , z] of s.lamps ?? []) { K.set({c: T.trim, r: 0.5}).box([x - 0.95, y0 - 0.04, z - 0.3], [x + 0.95, y0 + h * 0.18, z + 0.3], {faces: 'NSEWB'}); K.set({c: hexOf(T.bay), g: 3.2}).box([x - 0.85, y0 - 0.055, z - 0.22], [x + 0.85, y0 - 0.04, z + 0.22], {faces: 'NSEWB'}); }
  },
  garagewall(B, s, K) { K.set({c: B.T.shell, r: 0.5, m: 0.12, p: PAT.panel, q: 1}).box([s.min[0], floorOf(B, s), s.min[2]], s.max, {bevel: 0.04, step: 2}); K.set({c: B.T.trim, r: 0.7}).box([s.min[0] - 0.04, floorOf(B, s), s.min[2] - 0.04], [s.max[0] + 0.04, 0.3, s.max[2] + 0.04], {bevel: 0.02}); shade(B, s); },
  partition(B, s, K) {
    const T = B.T, [x0, y0, z0] = s.min, [x1, y1, z1] = s.max;
    K.set({c: T.trim, r: 0.5, m: 0.3}).box([x0, y0, z0], [x1, y0 + 0.12, z1]); K.box([x0, y1 - 0.06, z0], [x1, y1, z1], {bevel: 0.01}); K.set({c: 0xa58f73, r: 0.7, p: PAT.panel, q: 1}).box([x0 + 0.04, y0 + 0.12, z0 + 0.04], [x1 - 0.04, y1 - 0.06, z1 - 0.04], {step: 0.8});
    shade(B, s, 0.25, 0.35);
  },
  // ----- stairs and decks
  step(B, s, K) { const T = B.T, y = s.max[1]; K.set({c: T.steel, r: 0.5, m: 0.5, p: PAT.grate}).box([s.min[0], y - 0.05, s.min[2]], s.max, {faces: 'NSEWTB'}); K.set({c: T.second, r: 0.5}).box([s.min[0], y - 0.052, s.max[2] - 0.03], [s.max[0], y + 0.002, s.max[2] + 0.002], {faces: 'NSEWT'}); },
  grate(B, s, K) { const T = B.T; K.set({c: T.trim, r: 0.5, m: 0.4}).box([s.min[0], s.min[1], s.min[2]], [s.max[0], s.max[1] - 0.03, s.max[2]], {faces: 'NSEWB', bevel: 0.02}); K.set({c: T.steel, r: 0.5, m: 0.5, p: PAT.grate}).box([s.min[0], s.max[1] - 0.03, s.min[2]], s.max); },
};

const decor = {
  sign(B, d, K) {
    const T = B.T;
    if (d.ground) { K.set({c: T.second, r: 0.8}); K.word(d.text, {pos: [d.pos[0], (B.room ? 0 : YARD_Y) + 0.004, d.pos[2]], facing: 'T', h: d.h * 1.15, color: '#f2c230', yaw: d.yaw ?? 0}); return; }
    const f = d.facing, X = [f[2], 0, -f[0]], at = (u, v, w) => d.pos.map((p, i) => p + X[i] * u + (i === 1 ? v : 0) + f[i] * w);
    if (d.big) {
      // Letters of light before a dark board; the board stands off the wall and glows round its edge.
      K.with(null, () => {
        if (d.w > 5) K.chunk = 'shell';
        const w = d.w / 2, h = d.h / 2;
        K.set({c: T.accent, g: 1.4}).box(at(-w - 0.06, -h - 0.06, 0.02), at(w + 0.06, h + 0.06, 0.07), {faces: 'NSEWTB'});
        K.set({c: T.trim, r: 0.45, m: 0.3}).box(at(-w, -h, 0.04), at(w, h, 0.16), {bevel: 0.04, faces: 'NSEWTB'});
        K.word(d.text, {pos: at(0, 0, 0.165), facing: f, h: d.h * 0.98, w: d.w * 0.94, color: '#ffffff', glow: 1.7, px: 128});
      });
      return;
    }
    K.set({c: T.trim, r: 0.45, m: 0.3}).box(at(-d.w / 2, -d.h / 2, 0), at(d.w / 2, d.h / 2, 0.05), {bevel: 0.015, faces: 'NSEWTB'});
    K.word(d.text, {pos: at(0, 0, 0.05), facing: f, h: d.h * 0.86, w: d.w * 0.94, color: '#ffffff', glow: 0.9});
  },
  /** A board with ways: on two legs, or hung from a roof (`hang`: its height); `k` is its size. */
  waysign(B, d, K) {
    const T = B.T, a = (d.yaw ?? 180) * RAD, f = [-Math.sin(a), 0, -Math.cos(a)], X = [f[2], 0, -f[0]], n = d.lines.length, q = d.k ?? 1, h = (0.52 * n + 0.2) * q, w = 1.75 * q, y0 = d.hang ? d.hang - 0.22 - h : 1.05 * q;
    const at = (u, v, k) => [d.pos[0] + X[0] * u + f[0] * k, v, d.pos[2] + X[2] * u + f[2] * k], sl = (u, v, k, su, sv, sk) => K.slab(at(u, v, k), [su, sv, sk], {yaw: Math.atan2(f[0], f[2])});
    K.set({c: T.trim, r: 0.5, m: 0.4}); for (const s of [-1, 1]) if (d.hang) sl(s * (w - 0.25), d.hang - 0.11, 0, 0.05, 0.24, 0.05); else sl(s * (w - 0.25), (y0 + h) / 2, -0.05 * q, 0.12 * q, y0 + h, 0.12 * q);
    K.set({c: T.trim, r: 0.45, m: 0.3}); sl(0, y0 + h / 2, 0, w * 2, h, 0.1); K.set({c: T.accent, g: 1.3}); sl(0, y0 + h + 0.03, 0, w * 2, 0.05, 0.1);
    d.lines.forEach((t, i) => K.word(t, {pos: at(-w + 0.18 * q, y0 + h - (0.36 + i * 0.52) * q, 0.052), facing: f, h: 0.44 * q, w: w * 2 - 0.36 * q, align: 'left', color: '#ffffff', glow: 1.0}));
  },
  mast(B, d, K) {
    const T = B.T, [x, , z] = d.pos, a = (d.yaw ?? 180) * RAD, f = [-Math.sin(a), -Math.cos(a)], r = [-f[1], f[0]], h = d.h, low = h < 7;
    K.with(null, () => {
      K.out('shell');
      K.set({c: T.trim, r: 0.6, m: 0.2}).box([x - 0.42, YARD_Y, z - 0.42], [x + 0.42, 0.35, z + 0.42], {bevel: 0.05}); K.set({c: T.shell2, r: 0.4, m: 0.45}).cyl([x, 0.35, z], [x, h, z], low ? 0.09 : 0.17, low ? 0.07 : 0.09, 14, {rings: 3});
      const n = d.heads ?? 2, w = low ? 0.35 : 0.75;
      K.set({c: T.trim, r: 0.45, m: 0.4}); K.slab([x + f[0] * 0.35, h, z + f[1] * 0.35], [n * w * 1.25 + 0.2, 0.1, 0.16], {yaw: a});
      for (let i = 0; i < n; i++) { const u = (i - (n - 1) / 2) * w * 1.3, p = [x + r[0] * u + f[0] * 0.75, h + 0.02, z + r[1] * u + f[1] * 0.75]; K.set({c: T.trim, r: 0.45, m: 0.4}).slab(p, [w, 0.14, 0.7], {yaw: a, pitch: 0.22}); K.set({c: hexOf(T.lamp), g: 3.6}).slab([p[0], p[1] - 0.085, p[2]], [w * 0.86, 0.03, 0.58], {yaw: a, pitch: 0.22}); }
    });
    K.foot(x - 0.42, z - 0.42, x + 0.42, z + 0.42, YARD_Y, 0.35, 0.5);
  },
  stripe(B, d, K) { K.set({c: B.T.stripe ?? 0xe8e8e4, r: 0.8}).grid('y', 1, YARD_Y + 0.004, [d.min[0], d.max[0]], [d.min[1], d.max[1]]); },
  floormark(B, d, K) {
    const T = B.T, y = (B.room ? B.room.min[1] : YARD_Y) + 0.004, [x0, z0] = d.min, [x1, z1] = d.max, w = 0.1;
    const r = B.roomAt([(x0 + x1) / 2, 0.5, (z0 + z1) / 2], 0.3); if (r) K.in(r.light, 'in');
    K.set({c: T.second, r: 0.6, p: PAT.hazard}); for (const [a, b] of [[[x0, z0], [x1, z0 + w]], [[x0, z1 - w], [x1, z1]], [[x0, z0 + w], [x0 + w, z1 - w]], [[x1 - w, z0 + w], [x1, z1 - w]]]) K.grid('y', 1, y, [a[0], b[0]], [a[1], b[1]]);
  },
  stairs(B, d, K) {
    // Strings and handrails of a flight.
    const T = B.T, S = {N: [0, -1], S: [0, 1], E: [1, 0], W: [-1, 0]}[d.side], L = d.n * d.run, x = d.at[0], y = d.at[1], z = d.at[2], w = d.w / 2, a = Math.atan2(d.rise, L), len = Math.hypot(d.rise, L), cr = [-S[1], S[0]];
    const yaw = Math.atan2(-S[0], -S[1]);
    for (const q of [-1, 1]) {
      const m = (h) => [x + S[0] * L / 2 + cr[0] * q * (w - 0.03), y + d.rise / 2 + h, z + S[1] * L / 2 + cr[1] * q * (w - 0.03)];
      K.set({c: T.trim, r: 0.45, m: 0.4}).slab(m(-0.1), [0.06, 0.26, len], {yaw, pitch: a}); K.set({c: T.accent, r: 0.45}).slab(m(1.02), [0.05, 0.05, len], {yaw, pitch: a}); K.set({c: T.trim, r: 0.45, m: 0.4}).slab(m(0.55), [0.03, 0.03, len], {yaw, pitch: a});
      const n = Math.max(2, Math.round(L / 1.3)); for (let i = 0; i <= n; i++) { const t = i / n, p = [x + S[0] * L * t + cr[0] * q * (w - 0.03), y + d.rise * t, z + S[1] * L * t + cr[1] * q * (w - 0.03)]; K.box([p[0] - 0.02, p[1] - 0.05, p[2] - 0.02], [p[0] + 0.02, p[1] + 1.02, p[2] + 0.02]); }
    }
  },
  port(B, d, K) {
    // A hatch of the loader's rail in the wall: a roller shutter in a frame, a lamp over it.
    const T = B.T, [w, h] = d.size, z = d.pos[2], x = d.pos[0], y = d.pos[1] - h / 2;
    K.set({c: T.shell2, r: 0.45, m: 0.4, p: PAT.louvre, q: 1}).box([x - w / 2, y, z - 0.02], [x + w / 2, y + h, z + 0.05]); K.set({c: T.second, r: 0.5, p: PAT.hazard}).box([x - w / 2 - 0.18, y - 0.18, z], [x + w / 2 + 0.18, y, z + 0.2], {bevel: 0.02, faces: 'NSEWTB'});
    K.set({c: T.trim, r: 0.45, m: 0.3}); for (const q of [-1, 1]) K.box([x + q * (w / 2 + 0.09) - 0.09, y, z], [x + q * (w / 2 + 0.09) + 0.09, y + h + 0.18, z + 0.2], {bevel: 0.02}); K.box([x - w / 2, y + h, z], [x + w / 2, y + h + 0.18, z + 0.2], {bevel: 0.02, faces: 'NSEWTB'});
    K.set({c: 0xffe7c2, g: 2.2}).box([x - 0.4, y + h + 0.2, z + 0.1], [x + 0.4, y + h + 0.26, z + 0.3], {faces: 'NSEWB'});
  },
  loader(B, d, K) {
    // The rail of a bay's loader under the canopy; the arm on it is drawn by the part that moves it.
    const T = B.T, [x, y, z0] = d.from, z1 = d.to[2];
    K.set({c: T.second, r: 0.45, m: 0.2}); for (const q of [-1.15, 1.15]) K.box([x + q - 0.1, y - 0.42, z0], [x + q + 0.1, y - 0.16, z1], {faces: 'NSEWTB', bevel: 0.02, step: 5}); K.set({c: T.trim, r: 0.5, m: 0.4}); for (let z = z0 + 1.5; z < z1; z += 4) K.box([x - 1.3, y - 0.18, z - 0.06], [x + 1.3, y - 0.06, z + 0.06], {faces: 'NSEWTB'});
    if (z0 < 0 && Math.abs(d.from[2]) > 4 && !d.flat) for (let z = z0 + 3; z < 8; z += 5) void z;
  },
};

register({styles, decor});
export {styles, decor, placeMaterial, hash};
