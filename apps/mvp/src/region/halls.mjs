// What makes a hall a place of work: the slides by which crates come in from
// the docks, boards under the ceiling, zones and guides on the floor,
// stackers, piles of ingots, sparks at the tapholes.
import * as THREE from 'three';
import {register, PAT, GOOD, YARD_Y, clamp, cuts, lerp, rng, mix} from './pieces.mjs';
import {turned, shade, many} from './parts.mjs';
import {line} from './machines.mjs';

const RAD = Math.PI / 180;
/** Paint on a floor takes the light of the room it lies in. */
const lit = (B, K, x, z, y = 0.5) => { const r = B.roomAt([x, y, z], 0.3); if (r) K.in(r.light, 'in'); };
const floorAt = (B, p) => B.roomAt([p[0], p[1] + 1, p[2]], 0.3)?.min[1] ?? YARD_Y + 0.02;

const styles = {
  /** A stacker with forks and a cab: `yaw` looks along the forks. */
  lift(B, s, K) {
    const T = B.T, F = turned(B, s), y = s.min[1], w = F.W / 2, d = F.D / 2, back = -d + 0.02, mast = d - 1.15;
    const cyl = (a, b, r, n = 18, o) => K.cyl(F.at(...a), F.at(...b), r, r, n, o);
    K.set({c: T.accent, r: 0.4, m: 0.15}); F.box(-w + 0.06, y + 0.14, back, w - 0.06, y + 0.62, mast - 0.1, {bevel: 0.05}); F.box(-w + 0.06, y + 0.62, back, w - 0.06, y + 1.0, back + 0.62, {bevel: 0.07});
    K.set({c: T.trim, r: 0.55, m: 0.3}); F.box(-w + 0.1, y + 0.62, back + 0.62, w - 0.1, y + 0.68, mast - 0.12); F.box(-0.24, y + 0.68, back + 0.66, 0.24, y + 0.98, back + 1.08, {bevel: 0.05}); F.box(-0.24, y + 0.95, back + 0.56, 0.24, y + 1.5, back + 0.68, {bevel: 0.05});
    // The cage over the driver, the mast, the forks.
    K.set({c: T.trim, r: 0.45, m: 0.4}); for (const q of [-1, 1]) { F.box(q * (w - 0.12) - 0.03, y + 0.95, back + 0.12, q * (w - 0.12) + 0.03, y + 2.12, back + 0.18); F.box(q * (w - 0.12) - 0.03, y + 0.66, mast - 0.22, q * (w - 0.12) + 0.03, y + 2.12, mast - 0.16); F.box(q * (w - 0.12) - 0.03, y + 2.08, back + 0.12, q * (w - 0.12) + 0.03, y + 2.14, mast - 0.14); }
    for (let i = 0; i < 6; i++) { const v = lerp(back + 0.14, mast - 0.18, i / 5); F.box(-w + 0.12, y + 2.09, v - 0.025, w - 0.12, y + 2.13, v + 0.025); }
    K.set({c: T.steel, r: 0.35, m: 0.7}); for (const q of [-1, 1]) { F.box(q * 0.36 - 0.05, y + 0.08, mast - 0.05, q * 0.36 + 0.05, y + 2.5, mast + 0.08, {bevel: 0.01}); F.box(q * 0.27 - 0.06, y + 0.06, mast + 0.12, q * 0.27 + 0.06, y + 0.11, d - 0.02); F.box(q * 0.27 - 0.05, y + 0.06, mast + 0.12, q * 0.27 + 0.05, y + 0.6, mast + 0.17); }
    for (const v of [0.3, 1.3, 2.42]) F.box(-0.36, y + v, mast - 0.02, 0.36, y + v + 0.08, mast + 0.05); cyl([0, y + 0.3, mast + 0.02], [0, y + 2.1, mast + 0.02], 0.05, 10);
    K.set({c: 0x15181b, r: 0.8}); for (const q of [-1, 1]) for (const [v, r] of [[back + 0.32, 0.22], [mast - 0.12, 0.27]]) cyl([q * (w - 0.18), y + r, v], [q * w, y + r, v], r, 20);
    K.set({c: T.steel, r: 0.4, m: 0.6}); for (const q of [-1, 1]) for (const [v, r] of [[back + 0.32, 0.22], [mast - 0.12, 0.27]]) cyl([q * w, y + r, v], [q * (w + 0.012), y + r, v], r * 0.55, 14);
    K.set({c: 0x15181b, r: 0.6}); cyl([0, y + 1.02, mast - 0.42], [0, y + 1.05, mast - 0.4], 0.17, 18); K.set({c: 0xffb03a, g: 2.4}); cyl([0, y + 2.14, back + 0.4], [0, y + 2.24, back + 0.4], 0.06, 12); K.set({c: 0xfff2dc, g: 2.2}); for (const q of [-1, 1]) F.box(q * (w - 0.2) - 0.07, y + 1.92, mast - 0.16, q * (w - 0.2) + 0.07, y + 2.02, mast - 0.13);
    K.set({c: T.second, r: 0.5, p: PAT.hazard}); F.box(-w + 0.055, y + 0.18, back - 0.006, w - 0.055, y + 0.34, back);
    if (s.n) K.word(String(s.n), {pos: F.at(0, y + 0.8, back), facing: F.f.map((q) => -q), h: 0.34, color: '#ffffff', px: 96});
    shade(B, s, 0.35, 0.55);
  },
  /** Bars of metal on a pallet, layer across layer. */
  ingots(B, s, K) {
    const T = B.T, [x0, y0, z0] = s.min, [x1, y1, z1] = s.max, h = 0.13, n = Math.max(1, Math.floor((y1 - y0 - 0.14) / h)), R = rng(Math.round(x0 * 31 + z0 * 17));
    K.set({c: 0x6f5a40, r: 0.9}); for (const q of [0, 0.5, 1]) { const x = lerp(x0 + 0.06, x1 - 0.06, q); K.box([x - 0.06, y0, z0], [x + 0.06, y0 + 0.09, z1]); } for (let i = 0; i < 5; i++) { const z = lerp(z0 + 0.07, z1 - 0.07, i / 4); K.box([x0, y0 + 0.09, z - 0.07], [x1, y0 + 0.14, z + 0.07], {faces: 'NSEWT'}); }
    for (let i = 0; i < n; i++) {
      const x = i % 2, a = x ? z0 : x0, e = x ? z1 : x1, c = x ? x0 : z0, f = x ? x1 : z1, m = Math.max(2, Math.floor((e - a) / 0.21)), y = y0 + 0.14 + i * h;
      for (let j = 0; j < m; j++) { if (i === n - 1 && R() < 0.3) continue; const p = lerp(a, e, j / m) + 0.012, q = lerp(a, e, (j + 1) / m) - 0.012, k = 0.04 + R() * 0.03; K.set({c: mix(GOOD[s.good] ?? 0x8f9aa6, 0xffffff, R() * 0.16), r: 0.32, m: 0.75}); K.box(x ? [c + k, y + 0.004, p] : [p, y + 0.004, c + k], x ? [f - k, y + h - 0.004, q] : [q, y + h - 0.004, f - k], {bevel: 0.022, faces: 'NSEWT'}); }
    }
    void T; shade(B, s, 0.35, 0.55);
  },
};

const decor = {
  /** From a dock's port in the wall down to the floor: rollers between two rails. */
  slide(B, d, K) {
    const T = B.T, [z0, z1] = d.z, [y0, y1] = d.y, x = d.x, w = d.w / 2, sg = Math.sign(z1 - z0), zf = z1 - sg * 1.25, fl = floorAt(B, [x, 0, z1 - sg * 0.5]), r = B.roomAt([x, 1, z1], 0.5);
    if (r) K.in(r.light, 'in');
    const L = Math.hypot(zf - z0, y1 - y0), a = Math.atan2(y0 - y1, Math.abs(zf - z0)), mid = [x, (y0 + y1) / 2, (z0 + zf) / 2], pitch = sg * a;
    K.set({c: T.accent, r: 0.45, m: 0.2}); for (const q of [-1, 1]) { K.slab([x + q * w, mid[1], mid[2]], [0.08, 0.26, L + 0.12], {pitch}); K.box([x + q * w - 0.04, y1 - 0.13, Math.min(zf, z1)], [x + q * w + 0.04, y1 + 0.13, Math.max(zf, z1)], {faces: 'NSEWTB'}); }
    K.set({c: T.steel, r: 0.3, m: 0.75}); const n = Math.round(L / 0.19); for (let i = 0; i <= n; i++) { const e = i / n, y = lerp(y0, y1, e), z = lerp(z0, zf, e); K.cyl([x - w + 0.04, y, z], [x + w - 0.04, y, z], 0.045, 0.045, 7, {caps: ''}); } for (let i = 1; i < 7; i++) { const z = lerp(zf, z1, i / 7); K.cyl([x - w + 0.04, y1, z], [x + w - 0.04, y1, z], 0.045, 0.045, 7, {caps: ''}); }
    K.set({c: T.trim, r: 0.5, m: 0.4}); K.slab([x, mid[1] - 0.14, mid[2]], [d.w - 0.1, 0.03, L], {pitch}); for (const e of [0.12, 0.55, 1]) { const y = lerp(y0, y1, e), z = lerp(z0, zf, e); for (const q of [-1, 1]) K.box([x + q * w - 0.05, fl, z - 0.05], [x + q * w + 0.05, y - 0.1, z + 0.05]); K.box([x - w, y - 0.5, z - 0.03], [x + w, y - 0.44, z + 0.03], {faces: 'NSEWTB'}); }
    for (const q of [-1, 1]) K.box([x + q * w - 0.05, fl, z1 - sg * 0.12 - 0.05], [x + q * w + 0.05, y1 - 0.1, z1 - sg * 0.12 + 0.05]);
    K.set({c: T.second, r: 0.5, p: PAT.hazard}).box([x - w - 0.05, y1 - 0.13, Math.min(z1, z1 + sg * 0.05)], [x + w + 0.05, y1 + 0.16, Math.max(z1, z1 + sg * 0.05)], {faces: 'NSEWTB'});
    // The port: a frame, a shutter, its number, a lamp.
    const f = [0, 0, sg], bx = (u0, v0, d0, u1, v1, d1, o) => K.box([x + u0, y0 + v0, Math.min(z0 + sg * d0, z0 + sg * d1)], [x + u1, y0 + v1, Math.max(z0 + sg * d0, z0 + sg * d1)], {faces: 'NSEWTB', ...o});
    K.set({c: T.trim, r: 0.5, m: 0.3}); bx(-w - 0.3, -0.25, 0, -w - 0.05, 2.1, 0.22, {bevel: 0.03}); bx(w + 0.05, -0.25, 0, w + 0.3, 2.1, 0.22, {bevel: 0.03}); bx(-w - 0.3, 1.85, 0, w + 0.3, 2.35, 0.3, {bevel: 0.04}); K.set({c: 0x101316, r: 0.9}); bx(-w - 0.05, -0.2, 0.01, w + 0.05, 1.85, 0.02);
    K.set({c: T.shell2, r: 0.45, m: 0.4, p: PAT.louvre, q: 1}); bx(-w - 0.05, d.shut ? -0.1 : 1.15, 0.05, w + 0.05, 1.86, 0.09);
    K.set({c: d.shut ? 0xff3b22 : 0x4dff8f, g: 3}); bx(w + 0.12, 1.45, 0.22, w + 0.24, 1.57, 0.27);
    if (d.n) { K.set({c: T.accent, r: 0.5}); bx(-0.55, 2.42, 0, 0.55, 3.4, 0.05, {bevel: 0.02}); K.word(String(d.n), {pos: [x, y0 + 2.91, z0 + sg * 0.05], facing: f, h: 0.95, color: '#ffffff', glow: 1.1, px: 128}); }
    // What has just come down.
    if (!d.shut && d.good) { const z = z1 - sg * 0.68; K.set({c: GOOD[d.good] ?? T.accent, r: 0.55, m: 0.08, p: PAT.crate}).box([x - 0.5, y1 + 0.05, z - 0.5], [x + 0.5, y1 + 1.0, z + 0.5], {bevel: 0.022}); }
    K.foot(x - w, Math.min(z0, z1) + 0.4, x + w, Math.max(z0, z1), fl, 0.5, 0.45);
  },
  /** A board under the ceiling, read from both sides; `along`: 'x' or 'z', the way it is long. */
  hang(B, d, K) {
    const T = B.T, [x, y, z] = d.pos, r = B.roomAt([x, y, z], 0.2), top = r ? r.max[1] : y + 2, X = (d.along ?? 'x') === 'x', w = d.w / 2, h = (d.h ?? 1) / 2;
    const bx = (u0, v0, t, u1, v1, o) => K.box(X ? [x + u0, y + v0, z - t] : [x - t, y + v0, z + u0], X ? [x + u1, y + v1, z + t] : [x + t, y + v1, z + u1], {faces: 'NSEWTB', ...o});
    K.set({c: T.trim, r: 0.45, m: 0.3}); bx(-w, -h, 0.07, w, h, {bevel: 0.03}); K.set({c: d.c ?? T.accent, g: 0.9}); bx(-w, -h - 0.05, 0.072, w, -h); K.set({c: T.steel, r: 0.5, m: 0.5}); for (const q of [-1, 1]) { const p = X ? [x + q * w * 0.8, z] : [x, z + q * w * 0.8]; K.cyl([p[0], y + h, p[1]], [p[0], top, p[1]], 0.02, 0.02, 6, {caps: ''}); }
    for (const q of [-1, 1]) { const f = X ? [0, 0, q] : [q, 0, 0], at = (v) => [x + f[0] * 0.072, y + v, z + f[2] * 0.072]; K.word(d.text, {pos: at(d.sub ? h * 0.24 : 0), facing: f, h: h * (d.sub ? 1.25 : 1.7), w: d.w - 0.4, color: '#ffffff', glow: 1.2, px: 128}); if (d.sub) K.word(d.sub, {pos: at(-h * 0.56), facing: f, h: h * 0.6, w: d.w - 0.4, color: '#c9d3da', glow: 0.9, px: 96}); }
  },
  /** A field on the floor: a line round it, a word at its edge; `fill`: its colour, `planks`: laid of boards. */
  zone(B, d, K) {
    lit(B, K, (d.min[0] + d.max[0]) / 2, (d.min[1] + d.max[1]) / 2, (d.y ?? 0) + 0.5);
    const [x0, z0] = d.min, [x1, z1] = d.max, y = floorAt(B, [(x0 + x1) / 2, d.y ?? 0, (z0 + z1) / 2]) + 0.004, c = d.c ?? 0xe3b92e, w = d.line ?? 0.1;
    if (w) for (const [a, b] of [[[x0, z0], [x1, z0]], [[x1, z0], [x1, z1]], [[x1, z1], [x0, z1]], [[x0, z1], [x0, z0]]]) line(B, a, b, w, c, y);
    if (w && !d.fill) for (const [x, z, p, q] of [[x0, z0, 1, 1], [x1, z0, -1, 1], [x1, z1, -1, -1], [x0, z1, 1, -1]]) { line(B, [x, z + q * 0.1], [x + p * 0.9, z + q * 0.1], 0.26, c, y + 0.001); line(B, [x + p * 0.1, z], [x + p * 0.1, z + q * 0.9], 0.26, c, y + 0.001); }
    if (d.fill && !d.planks) K.set({c: d.fill, r: 0.6}).grid('y', 1, y - 0.002, cuts(x0, x1, 1.6), cuts(z0, z1, 1.6));
    if (d.planks) {
      // Boards 0.36 m wide, their ends staggered, each of its own tone.
      const R = rng(Math.round(x0 * 13 + z0 * 7)), n = Math.round((z1 - z0) / 0.36);
      K.set({c: mix(d.fill, 0x000000, 0.55), r: 0.8}).grid('y', 1, y - 0.003, cuts(x0, x1, 3), cuts(z0, z1, 3));
      for (let i = 0; i < n; i++) for (let x = x0 - R() * 1.9; x < x1; x += 2.1) { const a = Math.max(x0, x), b = Math.min(x1, x + 2.1); if (b - a < 0.05) continue; K.set({c: mix(d.fill, R() < 0.5 ? 0x000000 : 0xffffff, R() * 0.13), r: 0.52}).grid('y', 1, y - 0.001, [a + 0.004, b - 0.004], [lerp(z0, z1, i / n) + 0.004, lerp(z0, z1, (i + 1) / n) - 0.004]); }
    }
    if (d.text) { const a = (d.yaw ?? 0) * RAD, m = [(x0 + x1) / 2, (z0 + z1) / 2], e = [Math.sin(a), Math.cos(a)], k = (Math.abs(e[0]) * (x1 - x0) + Math.abs(e[1]) * (z1 - z0)) / 2 - (d.h ?? 0.9) * 0.75; K.word(d.text, {pos: [m[0] + e[0] * k, y + 0.002, m[1] + e[1] * k], facing: 'T', yaw: d.yaw ?? 0, h: d.h ?? 0.9, w: (Math.abs(e[0]) > 0.5 ? z1 - z0 : x1 - x0) - 0.8, color: d.ink ?? '#e3b92e', px: 128}); }
  },
  /** Coloured lines on the floor that lead to doors, a word at each end. */
  guide(B, d, K) {
    lit(B, K, d.pts[0][0], d.pts[0][1], (d.y ?? 0) + 0.5);
    const y = floorAt(B, [d.pts[0][0], d.y ?? 0, d.pts[0][1]]) + 0.004;
    for (let i = 0; i + 1 < d.pts.length; i++) { const [a, b] = [d.pts[i], d.pts[i + 1]], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, e = 0.07 / l; line(B, [a[0] - (b[0] - a[0]) * e, a[1] - (b[1] - a[1]) * e], [b[0] + (b[0] - a[0]) * e, b[1] + (b[1] - a[1]) * e], 0.14, d.c, y); }
    if (d.text) K.word(d.text, {pos: [d.at[0], y + 0.002, d.at[1]], facing: 'T', yaw: d.yaw ?? 0, h: d.h ?? 0.42, color: d.ink ?? '#ffffff', px: 96});
  },
  sparks(B, d) { (B.sparks ??= []).push(d); },
};

/** Sparks where the metal runs: the pull of the moon is weak, they fly far and slow. One mesh for all. */
function sparks(B) {
  const list = B.sparks; if (!list?.length) return;
  const n = 34, m = many(B, 'sparks', list.length * n, (k) => k.set({c: 0xffc27a, g: 3.6}).box([-0.011, -0.011, -0.06], [0.011, 0.011, 0.06], {faces: 'NSEWTB'}), {inside: true});
  m.userData.noCast = true; m.name = `${B.id}:in:sparks`;
  const S = [], R = rng(5), M = new THREE.Matrix4(), q = new THREE.Quaternion(), z = new THREE.Vector3(0, 0, 1), v = new THREE.Vector3(), p = new THREE.Vector3(), s = new THREE.Vector3();
  const start = (o) => { const d = o.d, a = (R() - 0.5) * 1.9; o.t = 0; o.T = 0.7 + R() * 1.5; o.v = [Math.sin(a) * (0.4 + R() * 1.5) + (d.v?.[0] ?? 0), 0.5 + R() * 1.9, Math.cos(a) * (0.4 + R() * 1.6) * (d.sg ?? 1) + (d.v?.[1] ?? 0)]; o.p = [d.pos[0] + (R() - 0.5) * 0.9, d.pos[1], d.pos[2]]; };
  for (const d of list) for (let i = 0; i < n; i++) { const o = {d}; start(o); o.t = R() * o.T; S.push(o); }
  B.K.moving.push((dt) => {
    if (!m.visible || B.near > 40) return;
    for (let i = 0; i < S.length; i++) {
      const o = S[i]; o.t += dt; if (o.t > o.T || o.p[1] + o.v[1] * o.t - 0.81 * o.t * o.t < 0.02) start(o);
      v.set(o.v[0], o.v[1] - 1.62 * o.t, o.v[2]); const l = v.length() || 1; q.setFromUnitVectors(z, v.multiplyScalar(1 / l));
      const k = 1 - clamp((o.t / o.T - 0.5) * 2); p.set(o.p[0] + o.v[0] * o.t, o.p[1] + o.v[1] * o.t - 0.81 * o.t * o.t, o.p[2] + o.v[2] * o.t); s.set(k, k, clamp(l * 0.45, 0.4, 1.6) * k); M.compose(p, q, s); m.setMatrixAt(i, M);
    }
    m.instanceMatrix.needsUpdate = true;
  });
}

const FACES = new Set(['icework', 'outpost:yard']);
/** The places where the wall is mined: a frame with a lamp and a number round each (what is mined in it is drawn by labour/drill.mjs). */
function faces(B) {
  if (!FACES.has(B.id)) return;
  const {K, T} = B; let i = 0;
  K.out('out');
  for (const s of B.P.spots ?? []) {
    if (s.kind !== 'face') continue; i++;
    const n = s.normal, r = [n[2], 0, -n[0]], w = s.size[0] / 2, h = s.size[1] / 2, at = (u, v, d) => [s.pos[0] + r[0] * u + n[0] * d, s.pos[1] + v, s.pos[2] + r[2] * u + n[2] * d];
    const bx = (u0, v0, d0, u1, v1, d1, o) => K.box(at(u0, v0, d0), at(u1, v1, d1), {faces: 'NSEWTB', ...o});
    K.set({c: T.second, r: 0.45, m: 0.2}); for (const q of [-1, 1]) { bx(q * (w + 0.18) - 0.07, YARD_Y - s.pos[1], -0.3, q * (w + 0.18) + 0.07, h + 0.4, 0.14, {bevel: 0.02}); bx(q * (w + 0.18) - 0.17, YARD_Y - s.pos[1], -0.3, q * (w + 0.18) + 0.17, YARD_Y - s.pos[1] + 0.09, 0.3, {bevel: 0.02}); }
    K.set({c: T.trim, r: 0.45, m: 0.3}); bx(-w - 0.32, h + 0.24, -0.4, w + 0.32, h + 0.56, 0.34, {bevel: 0.03}); K.set({c: 0xfff2dc, g: 3.2}); bx(-w + 0.1, h + 0.215, 0.12, w - 0.1, h + 0.24, 0.26);
    K.word(`ЗАБОЙ ${i}`, {pos: at(0, h + 0.4, 0.34), facing: n, h: 0.26, color: '#ffffff', glow: 1.2, px: 96});
  }
}
/** Their lamps light the wall. */
const faceLamps = (B) => { if (FACES.has(B.id)) for (const s of B.P.spots ?? []) if (s.kind === 'face') B.lamp([s.pos[0] + s.normal[0] * 0.7, s.pos[1] + s.size[1] / 2 + 0.3, s.pos[2] + s.normal[2] * 0.7], 1.9, {r: 8}); };

register({styles, decor, lit: faceLamps, after(B) { sparks(B); faces(B); }});
