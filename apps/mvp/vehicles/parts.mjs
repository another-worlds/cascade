// Parts that the vehicles share: wheels with their hub motors, arms and
// dampers, mudguards, seats, yokes, lamps, handles, service bays, plates.
// Written for the right side (+x outward); the left one is its mirror.
import * as THREE from 'three';
import {SIGNS, SCREWS} from '../src/region/cars/signs.mjs';
import {add, sub, mul, mad, cross, norm, dot, dist, rounded, rrect, ngon} from './solid.mjs';

const {PI, cos, sin} = Math;
export {SIGNS};
const X = (a) => new THREE.Matrix4().makeRotationX(a);
const Y = (a) => new THREE.Matrix4().makeRotationY(a);
const T = (x, y, z) => new THREE.Matrix4().makeTranslation(x, y, z);

/** A thin strip through points, `side` its width's direction. */
export function ribbon(s, mat, pts, side, w, t) {
  const n = pts.length;
  const tn = pts.map((p, i) => norm(sub(pts[Math.min(n - 1, i + 1)], pts[Math.max(0, i - 1)])));
  const nn = tn.map((d) => norm(cross(side, d)));
  const at = (i, a, b) => mad(mad(pts[i], side, a * w / 2), nn[i], b * t / 2);
  for (let i = 0; i + 1 < n; i++) {
    s.quad(mat, at(i, -1, 1), at(i, 1, 1), at(i + 1, 1, 1), at(i + 1, -1, 1), nn[i], nn[i], nn[i + 1], nn[i + 1]);
    s.quad(mat, at(i, -1, -1), at(i, 1, -1), at(i + 1, 1, -1), at(i + 1, -1, -1), mul(nn[i], -1), mul(nn[i], -1), mul(nn[i + 1], -1), mul(nn[i + 1], -1));
    if (t > 0.004) for (const a of [-1, 1]) s.quad(mat, at(i, a, -1), at(i, a, 1), at(i + 1, a, 1), at(i + 1, a, -1), mul(side, a));
  }
}
/** A ring of a square section round the axis x. */
function hoop(s, mat, x, r, a, b, seg) {
  s.lathe(mat, [[r - a, -b], [r, -b], [r + 0.0001, b], [r - a, b], [r - a, -b]], {p: [x, 0, 0], d: [1, 0, 0], seg, crease: 30});
}

/** The nodes of wheel i: pivot (suspension, steering) → squash (a flat tyre) → spin. */
export function wheelNodes(s, i, x, r, z) {
  s.node(`pivot_${i}`, 'root', [x, r, z]);
  s.node(`squash_${i}`, `pivot_${i}`, [x, r, z]);
  s.node(`spin_${i}`, `squash_${i}`, [x, r, z]);
}

/** Wheel i at [x, r, z]: style 'mesh' (steel springs), 'tweel' (segments on spokes), 'plate' (armoured), 'paddle'. */
export function wheel(s, i, {x, z, r, w, style, rim = 'rim'}) {
  wheelNodes(s, i, x, r, z);
  const side = x < 0 ? -1 : 1;
  const frame = T(x, r, z).multiply(new THREE.Matrix4().makeScale(side, 1, 1));
  s.at(`spin_${i}`, () => s.with(frame, () => WHEEL[style](s, r, w, rim)));
}
const around = (s, n, fn, off = 0) => { for (let k = 0; k < n; k++) s.with(X((k + off) / n * 2 * PI), () => fn(k)); };
/** The simple wheel of the middle model. */
function plainWheel(s, r, w, rim) {
  if (s.detail === 2) {
    s.lathe('tyre', [[r * 0.62, -w / 2], [r * 0.97, -w / 2], [r * 0.97, w / 2], [r * 0.62, w / 2, rim], [0, w * 0.4]], {d: [1, 0, 0], seg: 30, crease: 50});
    return;
  }
  s.lathe('tyre', [[r * 0.62, -w / 2], [r * 0.94, -w / 2], [r, -w * 0.32], [r, w * 0.32], [r * 0.94, w / 2], [r * 0.62, w / 2]], {d: [1, 0, 0], seg: s.detail === 1 ? 26 : 24, crease: 50});
  s.lathe(rim, [[0, -w * 0.42], [r * 0.64, -w * 0.42], [r * 0.64, w * 0.4], [0, w * 0.36]], {d: [1, 0, 0], seg: s.detail === 1 ? 22 : 18});
}

const WHEEL = {
  /** Springs of steel: slats in a chevron on two hoops, leaf spokes, a hub with its motor. */
  mesh(s, r, w, rim) {
    if (!s.fine) { plainWheel(s, r, w, 'steel'); return; }
    const n = 20;
    around(s, n, () => {
      for (const h of [-1, 1]) s.with(T(h * w * 0.245, r - 0.014, h * 0.0).multiply(Y(h * 0.3)), () => s.slat('tyre', [w * 0.53, 0.028, 2 * PI * r / n * 0.58], 0.008, true));
    });
    for (const h of [-1, 1]) hoop(s, 'steel', h * (w / 2 - 0.02), r - 0.024, 0.024, 0.011, h > 0 ? 34 : 24);
    // Leaf springs from the hub to the hoops. The hub is a ring round the drive
    // (diag-look/wheel.mjs), which stands still in it: the leaves start behind
    // the arm of its cap and lean out to the tread, so the wheel is a dish.
    const leaves = 8, R0 = 0.186;
    around(s, leaves, () => {
      for (const h of [-1, 1]) {
        const pts = [], x0 = h > 0 ? -0.022 : -0.075, x1 = h * (w / 2 - 0.047);
        for (let k = 0; k <= 3; k++) { const a = k / 3, R = R0 + (r - 0.04 - R0) * a, f = h * (0.62 * Math.sin(a * PI * 0.62)); pts.push([x0 + (x1 - x0) * a, cos(f) * R, sin(f) * R]); }
        ribbon(s, rim, pts, [1, 0, 0], 0.042, 0.004);
      }
    });
    s.lathe(rim, [[0.181, -w * 0.42], [0.192, -w * 0.39], [0.192, -0.004], [0.187, 0.002], [0.181, 0.002], [0.181, -w * 0.42]], {d: [1, 0, 0], seg: 30, crease: 30});
    s.lathe('dark', [[0, w * 0.40], [0.182, w * 0.40]], {d: [-1, 0, 0], seg: 20});
  },
  /** Rubber in segments on bent spokes, no air in it. */
  tweel(s, r, w, rim) {
    if (!s.fine) { plainWheel(s, r, w, rim); return; }
    const n = 15;
    // The band under the tread.
    s.lathe('tyre', [[r - 0.105, -w / 2 + 0.03], [r - 0.04, -w / 2 + 0.014], [r - 0.04, w / 2 - 0.014], [r - 0.105, w / 2 - 0.03], [r - 0.105, -w / 2 + 0.03]], {d: [1, 0, 0], seg: 22, crease: 60});
    around(s, n, () => {
      for (const h of [-1, 1]) s.with(X(h * PI / n / 2).multiply(T(h * w * 0.255, r - 0.022, 0)).multiply(Y(h * 0.16)), () => s.slat('tyre', [w * 0.47, 0.046, 2 * PI * r / n * 0.72], 0.012));
    });
    // Spokes: pairs of bent leaves.
    around(s, 16, (k) => {
      const R0 = r * 0.5, R1 = r - 0.1, f = (k % 2 ? 1 : -1) * 0.13;
      const pts = [0, 0.5, 1].map((a) => { const R = R0 + (R1 - R0) * a, g = f * sin(a * PI); return [0, cos(g) * R, sin(g) * R]; });
      ribbon(s, 'dark', pts, [1, 0, 0], w * 0.78, 0.004);
      s.quad('dark', ...[[-1, 0], [1, 0], [1, 1], [-1, 1]].map(([g, i]) => { const a = i ? pts[1] : pts[0]; return [w * 0.39, a[1] + 0, a[2] + g * 0.007]; }), [1, 0, 0]);
      s.quad('dark', ...[[-1, 0], [1, 0], [1, 1], [-1, 1]].map(([g, i]) => { const a = i ? pts[2] : pts[1]; return [w * 0.39, a[1] + 0, a[2] + g * 0.007]; }), [1, 0, 0]);
    });
    // The rim, a deep dish; its floor is a ring round the drive (diag-look/wheel.mjs), which stands still in it.
    s.lathe(rim, [[r * 0.51, -w * 0.41, 'dark'], [r * 0.515, w * 0.34], [r * 0.503, w * 0.372], [r * 0.490, w * 0.36], [r * 0.484, 0.056], [r * 0.470, 0.046], [0.224, 0.046], [0.220, 0.040], [0.220, -w * 0.30]], {d: [1, 0, 0], seg: 28});
    s.lathe('dark', [[0, w * 0.30], [r * 0.51, w * 0.30]], {d: [-1, 0, 0], seg: 20}); s.lathe('dark', [[0, -w * 0.41], [r * 0.51, -w * 0.41]], {d: [1, 0, 0], seg: 20});
    around(s, 10, () => s.nut('steel', [0.046, r * 0.418, 0], [1, 0, 0], 0.013, 0.012));
  },
  /** An armoured disc in a heavy segmented tyre. */
  plate(s, r, w, rim) {
    if (!s.fine) { plainWheel(s, r, w, rim); return; }
    const n = 14;
    s.lathe('tyre', [[r * 0.68, -w / 2 + 0.02], [r - 0.07, -w / 2], [r - 0.03, -w / 2 + 0.03], [r - 0.03, w / 2 - 0.03], [r - 0.07, w / 2], [r * 0.68, w / 2 - 0.02]], {d: [1, 0, 0], seg: 28, crease: 50});
    around(s, n, () => {
      for (const h of [-1, 1]) s.with(X(h * PI / n / 2).multiply(T(h * w * 0.26, r - 0.024, 0)).multiply(Y(h * 0.34)), () => s.slat('tyre', [w * 0.5, 0.05, 2 * PI * r / n * 0.6], 0.012));
    });
    // The disc is a dish: a heavy ring outside, its floor round the drive (diag-look/wheel.mjs), which stands still in it.
    s.lathe(rim, [[r * 0.7, w * 0.44], [r * 0.69, w * 0.46], [r * 0.655, w * 0.46], [r * 0.64, w * 0.385], [r * 0.545, w * 0.375], [r * 0.532, 0.052], [r * 0.515, 0.042], [0.224, 0.042], [0.220, 0.036], [0.220, -w * 0.30]], {d: [1, 0, 0], seg: 28});
    s.lathe('dark', [[0, w * 0.30], [r * 0.7, w * 0.46]], {d: [-1, 0, 0], seg: 20}); s.lathe('dark', [[0, -w * 0.3], [r * 0.7, -w * 0.46]], {d: [1, 0, 0], seg: 14});
    around(s, 6, () => {
      s.box('dark', [w * 0.383, r * 0.592, 0], [0.016, r * 0.075, r * 0.22], 0.005);
      s.with(X(PI / 6), () => s.nut('steel', [w * 0.38, r * 0.592, 0], [1, 0, 0], 0.018, 0.012));
    });
    around(s, 8, () => s.nut('steel', [0.042, r * 0.45, 0], [1, 0, 0], 0.012, 0.010));
  },
  /** Open spokes, tall paddles: for soft ground. */
  paddle(s, r, w, rim) {
    if (!s.fine) { plainWheel(s, r, w, rim); return; }
    const n = 16;
    s.lathe('tyre', [[r * 0.7, -w / 2 + 0.03], [r - 0.08, -w / 2], [r - 0.045, -w / 2 + 0.03], [r - 0.045, w / 2 - 0.03], [r - 0.08, w / 2], [r * 0.7, w / 2 - 0.03], [r * 0.68, 0], [r * 0.7, -w / 2 + 0.03]], {d: [1, 0, 0], seg: 32, crease: 45});
    around(s, n, (k) => s.with(T((k % 2 ? 1 : -1) * w * 0.07, r - 0.03, 0).multiply(Y(k % 2 ? 0.2 : -0.2)), () => s.slat('tyre', [w * 0.84, 0.07, 0.05], 0.014)));
    hoop(s, rim, w * 0.375, r * 0.71, 0.03, 0.02, 40);
    hoop(s, rim, -w * 0.4, r * 0.71, 0.03, 0.02, 28);
    // Pairs of pipes from a ring round the drive (diag-look/wheel.mjs), which stands still in it, out to the hoop.
    around(s, 5, () => { for (const h of [-1, 1]) s.with(X(h * 0.17), () => s.tube(rim, [[-0.004, 0.184, 0], [0.022, 0.236, 0], [w * 0.36, r * 0.70, 0]], 0.0145, {seg: 7, bend: 0.04, k: 2, caps: false})); });
    s.lathe('steel', [[0.180, -w * 0.36], [0.192, -w * 0.33], [0.192, -0.004], [0.187, 0.002], [0.180, 0.002], [0.180, -w * 0.36]], {d: [1, 0, 0], seg: 28, crease: 30});
    s.lathe('dark', [[0, w * 0.34], [0.182, w * 0.34]], {d: [-1, 0, 0], seg: 20});
  },
};

/** A link between the chassis and a wheel, redrawn each frame by the page: x of the node runs from a to b. */
export function link(s, name, a, b, {wheel = 0, ka = 0, kb = 1, mode = 'stretch', parent = 'root'}, draw) {
  const d = norm(sub(b, a));
  const zz = Math.abs(d[2]) < 0.9 ? [0, 0, 1] : [0, 1, 0];
  const y = norm(cross(zz, d)), z = cross(d, y);
  const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(...d), new THREE.Vector3(...y), new THREE.Vector3(...z)));
  s.node(name, parent, a, {q: [q.x, q.y, q.z, q.w]});
  (s.meta.links ??= []).push({node: name, a: a.slice(), b: b.slice(), wheel, ka, kb, mode, ref: zz});
  s.at(name, draw);
}

/**
 * Independent suspension of wheel i: two forked arms, a damper with its
 * spring, a drive shaft; `inx` where the arms start on the chassis, `kin` the hub's carrier.
 */
export function suspension(s, i, {x, z, r, inx, w, low = 0.12, high = 0.13, drop = 0.03, spread = 0.2, top = null, mat = 'steel', spring = 'accent', tube = 0.024, air = false}) {
  if (s.detail === 2) return;
  const g = x < 0 ? -1 : 1, X_ = (v) => g * v;
  const ax = Math.abs(x), kx = ax - w / 2 - 0.06; // the king pin
  // The carrier: hub motor's drum and the two joints.
  s.at(`pivot_${i}`, () => {
    s.cyl('dark', [X_(ax - w * 0.3), r, z], [X_(kx - 0.05), r, z], r * 0.3, {seg: 14, b: 0.012});
    s.small(() => {
      s.box(mat, [X_(kx), r, z], [0.06, low + high + 0.08, 0.09], 0.014);
      // A cable to the motor.
      s.tube('cable', [[X_(kx - 0.02), r + r * 0.27, z + 0.07], [X_(kx - 0.1), r + r * 0.34, z + 0.12], [X_(inx + 0.06), r + r * 0.29, z + 0.14]], 0.009, {seg: 5, bend: 0.08, k: 3, caps: false});
    });
  });
  const lowA = [X_(inx), r - low + drop + 0.02, z], lowB = [X_(kx), r - low, z];
  const highA = [X_(inx + 0.02), r + high + drop, z], highB = [X_(kx - 0.01), r + high, z];
  const arm = (a, b, sp, th) => () => {
    for (const h of [-1, 1]) s.tube(mat, [[a[0], a[1], a[2] + h * sp], [a[0] + (b[0] - a[0]) * 0.72, a[1] + (b[1] - a[1]) * 0.72, a[2] + h * sp * 0.32], [b[0], b[1], b[2] + h * 0.02]], th, {seg: 6, bend: air ? 0 : 0.06, k: 2, caps: false});
    s.small(() => {
      s.box(mat, [a[0] + (b[0] - a[0]) * 0.66, a[1] + (b[1] - a[1]) * 0.66, z], [0.03, th * 1.6, sp * 0.8], 0.006);
      if (!air) for (const h of [-1, 1]) s.cyl('dark', [a[0], a[1], z + h * sp - 0.035], [a[0], a[1], z + h * sp + 0.035], th * 1.55, {seg: 8, b: 0});
    });
  };
  link(s, `armL_${i}`, lowA, lowB, {wheel: i}, arm(lowA, lowB, spread, tube));
  s.mid(() => { if (s.fine) link(s, `armU_${i}`, highA, highB, {wheel: i}, arm(highA, highB, spread * 0.8, tube * 0.8)); });
  if (!s.fine) return;
  link(s, `shaft_${i}`, [X_(inx - 0.05), r + 0.03, z], [X_(kx - 0.06), r, z], {wheel: i}, () => {
    const a = [X_(inx - 0.05), r + 0.03, z], b = [X_(kx - 0.06), r, z];
    s.cyl('metal', a, b, tube * 0.8, {seg: 8, caps: false});
    s.lathe('black', air ? [[tube * 2.2, 0], [tube * 0.9, 0.09]] : [[tube * 2.2, 0], [tube * 1.6, 0.025], [tube * 1.9, 0.045], [tube * 0.9, 0.09]], {p: b, d: sub(a, b), seg: air ? 8 : 10});
  });
  // The damper from the lower arm up to the chassis.
  const k = 0.62;
  const foot = [lowA[0] + (lowB[0] - lowA[0]) * k, lowA[1] + (lowB[1] - lowA[1]) * k + 0.03, z];
  const head = top ? [X_(top[0]), top[1], z + (top[2] ?? 0)] : [X_(inx + 0.05), r + r * 0.95, z];
  const L = dist(foot, head), u = norm(sub(head, foot));
  if (air) {
    link(s, `rod_${i}`, foot, head, {wheel: i, ka: k, kb: 0}, () => {
      const q = tube * 2.6;
      s.lathe('hose', [[q * 0.8, 0], [q * 1.05, L * 0.1], [q * 1.05, L * 0.24], [q * 0.8, L * 0.32], [q * 1.05, L * 0.4], [q * 1.05, L * 0.56], [q * 0.8, L * 0.62], [q * 0.55, L * 0.62, 'metal'], [q * 0.5, L]], {p: foot, d: u, seg: 12, crease: 50});
    });
    return;
  }
  link(s, `rod_${i}`, foot, head, {wheel: i, ka: k, kb: 0, mode: 'aim'}, () => {
    s.cyl('metal', foot, mad(foot, u, L * 0.6), 0.016, {seg: 8, caps: false});
    s.cyl('dark', mad(foot, u, -0.02), mad(foot, u, 0.045), 0.032, {seg: 8});
    s.lathe('dark', [[0.02, 0], [0.058, 0], [0.058, 0.014], [0.02, 0.02]], {p: mad(foot, u, 0.06), d: u, seg: 12});
  });
  link(s, `can_${i}`, head, foot, {wheel: i, ka: 0, kb: k, mode: 'aim'}, () => {
    s.cyl('dark', mad(head, u, 0.02), mad(head, u, -L * 0.5), 0.034, {seg: 10, b: 0});
    s.lathe('dark', [[0.02, 0], [0.06, 0], [0.06, 0.016], [0.02, 0.022]], {p: mad(head, u, -0.03), d: mul(u, -1), seg: 12});
  });
  // The spring stretches between the two plates.
  const sa = mad(foot, u, 0.075), sb = mad(head, u, -0.052);
  link(s, `spring_${i}`, sa, sb, {wheel: i, ka: k, kb: 0}, () => {
    const turns = 5, n = turns * 7, sL = dist(sa, sb);
    const e1 = norm(cross(u, [0, 0, 1])), e2 = cross(u, e1);
    const pts = Array.from({length: n + 1}, (_, j) => { const f = j / n * turns * 2 * PI; return add(add(mad(sa, u, sL * j / n), mul(e1, cos(f) * 0.047)), mul(e2, sin(f) * 0.047)); });
    s.tube(spring, pts, 0.0075, {seg: 4, caps: false});
  });
}

/** A mudguard that rides with the wheel: an arc from a0 to a1 (degrees, 0 ahead, 90 on top). */
export function fender(s, node, {x, r, z, w, a0 = 25, a1 = 165, gap = 0.035, mat = 'paint', n = 12, stay = true, flare = 0}) {
  const R = r + gap, t = 0.016;
  const at = (a, q) => [z - cos(a * PI / 180) * q, r + sin(a * PI / 180) * q];
  const outer = [], inner = [];
  const k = s.fine ? n : 5;
  for (let i = 0; i <= k; i++) { const a = a0 + (a1 - a0) * i / k; outer.push(at(a, R + t)); inner.push(at(a, R)); }
  s.at(node, () => {
    const g = x < 0 ? -1 : 1;
    s.prism(mat, [...outer, ...inner.reverse()], x - g * (w / 2), x + g * (w / 2 + flare), {b: 0.006, smooth: 40});
    if (stay) s.small(() => {
      // The stay down to the hub, and a rib along the top.
      for (const a of [a0 + 22, a1 - 22]) { const p = at(a, R), c = at(a, r * 0.34); s.tube('steel', [[x - g * (w / 2 + 0.012), p[1], p[0]], [x - g * (w / 2 + 0.03), (p[1] + c[1]) / 2, (p[0] + c[0]) / 2], [x - g * (w / 2 + 0.05), c[1], c[0]]], 0.011, {seg: 5, bend: 0.05, k: 1, caps: false}); }
    });
  });
}

/** A seat: `p` where the cushion's top meets the back, looking along −z. */
export function seat(s, p, {w = 0.5, d = 0.46, h = 0.62, tilt = 14, base = 0.2, accent = 'seat2', belts = true, head = true} = {}) {
  s.into('int', () => s.place(p, null, () => {
    const hw = w / 2;
    if (!s.fine) { s.box('seat', [0, -0.05, -d / 2], [w, 0.12, d], 0); s.place([0, 0, 0], [tilt, 0, 0], () => s.box('seat', [0, h / 2, 0.05], [w, h, 0.12], 0)); return; }
    // The shell under it.
    s.prism('dash', [[-d + 0.02, -0.05], [0.02, -0.13], [0.03, -base], [-d + 0.08, -base]], -hw + 0.02, hw - 0.02, {b: 0.012});
    // Cushion: the middle and two bolsters.
    const cush = rounded([[-d, -0.1], [-d - 0.015, 0.0], [-d + 0.03, 0.035], [-0.02, 0.0], [0.0, -0.1]], [0, 0.03, 0.03, 0.02, 0], 2);
    s.prism('seat', cush, -hw + 0.075, hw - 0.075, {b: 0.018, smooth: 40});
    for (const g of [-1, 1]) {
      const b = rounded([[-d + 0.02, -0.1], [-d, 0.02], [-d + 0.06, 0.075], [-0.05, 0.06], [0.02, 0.02], [0.02, -0.1]], [0, 0.03, 0.05, 0.05, 0, 0], 2);
      s.prism(g < 0 ? 'seat' : 'seat', b, g * (hw - 0.078), g * hw, {b: 0.022, smooth: 40});
    }
    s.box(accent, [0, 0.029, -d * 0.55], [w - 0.17, 0.006, 0.03], 0.002, [2, 0, 0]);
    s.place([0, -0.01, 0.02], [tilt, 0, 0], () => {
      s.prism('dash', rounded([[0.09, -0.08], [0.09, h * 0.86], [0.05, h], [0.03, h], [0.03, -0.08]], [0, 0.05, 0.02, 0, 0], 2), -hw + 0.01, hw - 0.01, {b: 0.012, smooth: 40});
      const back = rounded([[0.06, 0], [0.06, h - 0.02], [-0.02, h - 0.03], [-0.045, h * 0.62], [-0.06, h * 0.3], [-0.03, 0.0]], [0, 0.03, 0.04, 0.1, 0, 0], 2);
      s.prism('seat', back, -hw + 0.085, hw - 0.085, {b: 0.018, smooth: 40});
      for (const g of [-1, 1]) {
        const b = rounded([[0.07, -0.02], [0.07, h * 0.9], [-0.03, h * 0.92], [-0.115, h * 0.6], [-0.12, h * 0.28], [-0.06, 0.0]], [0, 0.04, 0.05, 0.1, 0, 0], 2);
        s.prism('seat', b, g * (hw - 0.085), g * hw, {b: 0.022, smooth: 40});
      }
      s.box(accent, [0, h * 0.8, -0.034], [w - 0.18, 0.03, 0.01], 0.003, [-6, 0, 0]);
      if (head) {
        s.prism('seat', rounded([[0.07, h + 0.035], [0.07, h + 0.2], [-0.02, h + 0.2], [-0.045, h + 0.04]], 0.028, 2), -0.13, 0.13, {b: 0.022, smooth: 40});
        for (const g of [-1, 1]) s.cyl('inmetal', [g * 0.06, h - 0.02, 0.045], [g * 0.06, h + 0.06, 0.045], 0.008, {seg: 8});
      }
      // Belts over the shoulders to the buckle.
      if (belts) for (const g of [-1, 1]) {
        ribbon(s, accent, [[g * 0.09, h + 0.02, 0.03], [g * 0.095, h - 0.02, -0.035], [g * 0.1, h * 0.6, -0.066], [g * 0.075, h * 0.3, -0.082], [g * 0.04, 0.09, -0.07]], [1, 0, 0], 0.045, 0.004);
      }
    });
    if (belts) { s.box('inmetal', [0, 0.062, -0.075], [0.07, 0.05, 0.02], 0.006, [-20, 0, 0]); s.box(accent, [0, 0.062, -0.0865], [0.03, 0.022, 0.006], 0.002, [-20, 0, 0]); }
  }));
}

/** A yoke in its own node: `p` its middle, `tilt` how far its top leans away. */
export function yoke(s, p, {tilt = 24, w = 0.36, deg = 46, name = 'yoke', parent = 'body', column = 0.3, badge = 'gear'} = {}) {
  const a = tilt * PI / 180;
  s.node(name, parent, p);
  (s.meta.turns ??= {})[name] = {node: name, axis: [0, sin(a), cos(a)], deg: -deg};
  // Where the driver's hands are: the middle of each handle, its way up, the way back to the wrist.
  const lean = (x, y, z) => [x, y * cos(a) + z * sin(a), z * cos(a) - y * sin(a)];
  (s.meta.grips ??= {}).driver = [-1, 1].map((g) => ({node: name, p: add(p, lean(g * w * 0.4925, 0.05, -0.002)), a: lean(g * -0.08, 1, -0.08), b: lean(g * 0.55, 0, 0.84), r: 0.0215}));
  s.into('int', () => {
    // The column stays, the yoke turns.
    s.place(p, [-tilt, 0, 0], () => {
      s.cyl('dash', [0, 0, -column], [0, 0, -0.045], 0.042, {seg: 16, r1: 0.05});
      s.small(() => { s.box('dash', [0, -0.005, -0.1], [0.16, 0.05, 0.06], 0.012); s.cyl('grip', [0.08, 0, -0.1], [0.19, 0.03, -0.07], 0.012, {seg: 8}); s.cyl('grip', [-0.08, 0, -0.1], [-0.19, 0.03, -0.07], 0.012, {seg: 8}); });
    });
    s.at(name, () => s.place(p, [-tilt, 0, 0], () => {
      const h = w / 2;
      if (!s.fine) { s.box('grip', [0, -0.03, 0], [w, 0.04, 0.03], 0); return; }
      // The hub with a badge.
      s.lathe('dash', [[0.05, -0.034], [0.062, -0.03], [0.064, 0.006], [0.056, 0.022], [0.047, 0.027], [0.043, 0.022], [0, 0.022]], {d: [0, 0, 1], seg: 28, crease: 50});
      s.lathe('inaccent', [[0.0475, 0.0265], [0.0465, 0.0295], [0.0435, 0.0295], [0.0425, 0.0225]], {d: [0, 0, 1], seg: 28});
      s.sign(SIGNS[badge], [0, 0, 0.0225], [0, 0, 1], [0, 1, 0], 0.05 * Math.min(1, SIGNS[badge].h / SIGNS[badge].w * 1.3), 'inink');
      // Two arms and the lower bow.
      for (const g of [-1, 1]) {
        s.box('dash', [g * (h * 0.52), 0.002, -0.004], [h * 0.78, 0.036, 0.022], 0.008, [0, 0, g * 6]);
        s.box('inmetal', [g * (h * 0.5), 0.0035, 0.0085], [h * 0.5, 0.016, 0.004], 0.0015, [0, 0, g * 6]);
        // The grip: a bent handle.
        const G = [[g * h * 0.86, -0.105, -0.006], [g * h * 0.99, -0.05, 0.0], [g * h * 1.0, 0.03, 0.002], [g * h * 0.93, 0.108, -0.012]];
        s.tube('grip', G, (t) => 0.0185 + 0.0035 * sin(t * PI), {seg: 12, bend: 0.06, k: 4});
        s.lathe('dash', [[0.0225, 0], [0.0225, 0.014], [0.0165, 0.0225], [0, 0.026]], {p: [g * h * 0.932, 0.104, -0.0115], d: [-g * 0.07 * h, 0.078, -0.014], seg: 14, crease: 60});
        // Thumb keys.
        s.box(g < 0 ? 'swLight' : 'swWarn', [g * h * 0.82, 0.052, 0.012], [0.018, 0.018, 0.012], 0.004);
        s.box('inmetal', [g * h * 0.82, 0.022, 0.011], [0.018, 0.018, 0.012], 0.004);
        // A paddle behind.
        s.box('inaccent', [g * h * 0.86, 0.02, -0.036], [0.07, 0.05, 0.006], 0.003, [0, g * 14, 0]);
      }
      s.tube('grip', [[-h * 0.88, -0.098, -0.006], [-h * 0.62, -0.128, -0.01], [h * 0.62, -0.128, -0.01], [h * 0.88, -0.098, -0.006]], 0.0145, {seg: 9, bend: 0.07, k: 3});
    }));
  });
}

/** Two pedals hanging under the dash; they move with the throttle and the brake. */
export function pedals(s, p, {parent = 'body', gap = 0.17} = {}) {
  s.meta.turns ??= {};
  for (const [name, g] of [['throttle', 1], ['brake', -1]]) {
    const q = [p[0] + g * gap / 2, p[1], p[2]];
    const n = `pedal_${name}`;
    s.node(n, parent, q);
    s.meta.turns[name] = {node: n, axis: [1, 0, 0], deg: 18};
    if (!s.fine) continue;
    s.into('int', () => s.at(n, () => {
      s.tube('inmetal', [q, add(q, [0, -0.14, 0.03]), add(q, [0, -0.2, 0.07])], 0.009, {seg: 6, bend: 0.05});
      s.box('grip', add(q, [0, -0.205, 0.075]), [g > 0 ? 0.075 : 0.1, 0.1, 0.014], 0.005, [-32, 0, 0]);
      s.small(() => { for (let k = -1; k <= 1; k++) s.box('inmetal', add(q, [0, -0.199 + k * 0.026, 0.0835 + k * 0.0165]), [g > 0 ? 0.06 : 0.085, 0.006, 0.004], 0.001, [-32, 0, 0]); });
    }));
  }
}

/** A lever with a knob: node, pivot, its top, the axis it turns about. */
export function lever(s, name, p, top, {axis = [1, 0, 0], deg = 20, parent = 'body', knob = 'grip', r = 0.022, ring = 'inaccent'} = {}) {
  s.node(name, parent, p);
  (s.meta.turns ??= {})[name] = {node: name, axis, deg};
  if (!s.fine) return;
  s.into('int', () => s.at(name, () => {
    s.cyl('inmetal', p, top, 0.008, {seg: 8});
    const d = norm(sub(top, p));
    s.lathe(knob, [[0, -0.036], [r * 0.62, -0.035], [r * 0.74, -0.03], [r * 0.9, -0.016], [r * 0.99, 0.0], [r, 0.011], [r * 0.93, 0.022], [r * 0.76, 0.031], [r * 0.46, 0.037], [0, 0.039]], {p: top, d, seg: 26, crease: 70});
    s.small(() => s.lathe(ring, [[r * 0.72, -0.038], [r * 0.78, -0.036], [r * 0.72, -0.031]], {p: top, d, seg: 22}));
  }));
}

/** A round lamp: bezel, bowl, glass with a rim; faces `d`. */
export function lampRound(s, lens, p, d, r, {bezel = 'dark', ring = 'metal', depth = 0.05, ribs = false} = {}) {
  d = norm(d);
  if (!s.fine) { s.lathe(lens, [[0, 0.004], [r, 0.004]], {p, d, seg: 14}); return; }
  s.lathe(bezel, [[r * 1.28, -depth], [r * 1.28, 0.006], [r * 1.22, 0.014], [r * 1.05, 0.014], [r * 1.0, 0.002]], {p, d, seg: 18, crease: 40});
  s.lathe(ring, [[r * 1.02, 0.015], [r * 0.93, 0.006]], {p, d, seg: 18});
  s.lathe(lens, [[r * 0.95, 0.005], [r * 0.6, 0.016], [0, 0.021]], {p, d, seg: 14, crease: 60});
  s.sign(SIGNS.lens, mad(p, d, 0.0205), d, Math.abs(d[1]) > 0.9 ? [0, 0, -1] : [0, 1, 0], r * 1.86, 'inkDark');
  // Cooling ribs behind.
  if (ribs) for (let i = 0; i < 2; i++) s.lathe(bezel, [[r * 0.6, -0.007], [r * 1.18 - i * r * 0.16, -0.007], [r * 1.18 - i * r * 0.16, 0.007], [r * 0.6, 0.007]], {p: mad(p, d, -depth - 0.02 - i * 0.028), d, seg: 14});
}
/** A bar lamp in a housing: centre, facing d (mostly ±z), size [w, h]. */
export function lampBar(s, lens, p, d, w, h, {bezel = 'dark', deep = 0.04, cells = 0, up = [0, 1, 0]} = {}) {
  d = norm(d); const r = norm(cross(up, d)), u = cross(d, r);
  const at = (a, b, c = 0) => add(add(mad(p, r, a), mul(u, b)), mul(d, c));
  const poly = (a, b) => [at(-a, -b), at(a, -b), at(a, b), at(-a, b)];
  if (!s.fine) { s.panel(lens, poly(w / 2, h / 2), {out: d}); return; }
  const o = [[-w / 2 - 0.014, -h / 2 - 0.014], [w / 2 + 0.014, -h / 2 - 0.014], [w / 2 + 0.014, h / 2 + 0.014], [-w / 2 - 0.014, h / 2 + 0.014]];
  s.panel(bezel, rounded(o, 0.014, 2).map(([a, b]) => at(a, b, 0.008)), {out: d, t: deep, b: 0.005, holes: [rounded([[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]], 0.006, 1).map(([a, b]) => at(a, b, 0.008))]});
  s.panel(lens, [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]].map(([a, b]) => at(a, b, 0.001)), {out: d, t: 0.01, b: 0.004, back: false});
  { const R = SIGNS.lensBar, part = Math.min(1, w / h * R.h / R.w), v = R.uv; s.sign({w: R.w * part, h: R.h, uv: [v[0], v[1], v[0] + (v[2] - v[0]) * part, v[3]]}, at(0, 0, 0.0015), d, u, h, 'inkDark', w * R.h / (h * R.w * part)); }
  for (let i = 1; i < cells; i++) { const a = -w / 2 + w * i / cells; s.quad(bezel, at(a - 0.004, -h / 2, 0.005), at(a + 0.004, -h / 2, 0.005), at(a + 0.004, h / 2, 0.005), at(a - 0.004, h / 2, 0.005), d); }
}

/** A grab rail through its two ends, standing off the wall by `out`. */
export function rail(s, mat, a, b, out, {r = 0.013, feet = true} = {}) {
  const d = norm(sub(b, a));
  s.tube(mat, [a, add(a, out), add(b, out), b], r, {seg: 6, bend: 0.035, k: 2, caps: false});
  if (feet) s.small(() => { for (const p of [a, b]) s.lathe(mat, [[r * 2.3, 0], [r * 1.1, 0.012]], {p, d: out, seg: 10}); });
  void d;
}
/** A row of bolts on a face. */
export function bolts(s, mat, pts, d, r = 0.009, h = 0.006) { s.small(() => { for (const p of pts) s.nut(mat, p, d, r, h); }); }

/** A paddle handle in a dished plate on a door: centre, facing d, along z. */
export function handle(s, p, d, {w = 0.15, mat = 'dark', bar = 'metal'} = {}) {
  s.small(() => {
    d = norm(d); const u = norm(cross(d, [0, 0, 1])), z = [0, 0, 1];
    const at = (a, b, c) => add(add(mad(p, z, a), mul(u, b)), mul(d, c));
    s.panel(mat, rrect(-w / 2, -0.035, w / 2, 0.035, 0.018, 3).map(([a, b]) => at(a, b, 0.004)), {out: d, t: 0.006, b: 0.003, back: false});
    s.tube(bar, [at(-w * 0.36, 0.004, 0.0), at(-w * 0.3, 0.004, 0.034), at(w * 0.3, 0.004, 0.034), at(w * 0.36, 0.004, 0.0)], 0.0085, {seg: 6, bend: 0.018, k: 1, caps: false});
  });
}

/** A round or square cap with a lamp of a part's state. */
export function statusLamp(s, lens, p, d, r = 0.016) {
  s.small(() => { s.lathe('dark', [[r * 1.6, 0], [r * 1.6, 0.006], [r * 1.35, 0.009], [r, 0.007]], {p, d, seg: 14}); s.lathe(lens, [[r, 0.006], [r * 0.6, 0.0125], [0, 0.014]], {p, d, seg: 12}); });
}

/** A bay cut into a wall: `ring` the corners of its mouth on the skin, `n` the way out, `deep` how far it goes in. Its walls look into it. */
export function niche(s, ring, n, deep, mat = 'dark', back = 'black') {
  n = norm(n);
  const mid = mul(ring.reduce((a, p) => add(a, p), [0, 0, 0]), 1 / ring.length), low = ring.map((p) => mad(p, n, -deep));
  ring.forEach((p, i) => { const j = (i + 1) % ring.length, e = norm(cross(sub(ring[j], p), n)), o = dot(e, sub(mid, p)) < 0 ? mul(e, -1) : e; s.quad(mat, p, ring[j], low[j], low[i], o); });
  s.quad(back, ...low, n);
}
/** A part that a heavy blow bends: it turns about `p` by `deg` as the damage grows. */
export function bent(s, name, p, axis, deg, fn, parent = 'body') {
  s.node(name, parent, p);
  if (!(s.meta.bent ??= []).some((b) => b.node === name)) s.meta.bent.push({node: name, axis, deg});
  s.at(name, fn);
}
/** Torn cables that hang out of a broken part: hidden while it works. `d` the way out, `l` how far they hang. */
export function torn(s, id, p, d, l = 0.3) {
  const name = `hang_${id}`;
  s.node(name, 'body', p);
  s.small(() => s.at(name, () => {
    d = norm(d); const side = norm(Math.abs(d[1]) > 0.9 ? [1, 0, 0] : cross([0, 1, 0], d));
    [['cable', -0.5, 1], ['accent', 0.1, 0.72], ['hose', 0.6, 0.86]].forEach(([mat, a, k], i) => {
      const q = mad(p, side, a * l * 0.3), o = mad(mad(q, d, l * (0.24 + 0.07 * i)), side, a * l * 0.16), e = mad(mad(o, [0, -1, 0], l * k), side, a * l * 0.22);
      const f = mad(mad(e, d, l * 0.12), [0, 1, 0], l * 0.06);
      s.tube(mat, [q, o, e, f], 0.009 + l * 0.008, {seg: 5, bend: l * 0.2, k: 2, caps: false});
      s.tube('warm', [f, mad(f, norm(sub(f, e)), l * 0.09)], 0.004 + l * 0.004, {seg: 4, caps: false});
    });
  }));
}
/** A thing on a cord under the roof; the page swings it (the gravity here is weak, so slowly). `stand`: on a spring instead, it nods. */
export function charm(s, p, l, draw, stand = false) {
  s.node('charm', 'body', p);
  s.meta.charm = {node: 'charm', l, stand};
  const e = add(p, [0, stand ? l : -l, 0]);
  s.small(() => s.into('int', () => s.at('charm', () => {
    if (stand) s.tube('inmetal', Array.from({length: 25}, (_, i) => [p[0] + cos(i * PI / 3) * 0.008, p[1] + l * i / 24, p[2] + sin(i * PI / 3) * 0.008]), 0.0016, {seg: 3, caps: false});
    else s.tube('inink', [p, e], 0.0016, {seg: 4, caps: false});
    draw(e);
  })));
}

/** A groove between two plates: along points that lie on a face looking to `n`. */
export function seam(s, pts, n, w = 0.016, mat = 'inkDark') {
  n = norm(n);
  for (let i = 0; i + 1 < pts.length; i++) { const a = pts[i], b = pts[i + 1], R = SIGNS.seam; s.sign(R, mul(add(a, b), 0.5), n, cross(n, norm(sub(b, a))), w, mat, dist(a, b) / (w * R.w / R.h)); }
}
/** A row of flush screws from a to b on a face looking to `n`: a picture, two triangles for eight of them. */
export function screws(s, a, b, n, h = 0.026, mat = 'inkDark') {
  n = norm(n);
  const L = dist(a, b), d = norm(sub(b, a)), up = cross(n, d), R = SIGNS.screws, N = Math.max(1, Math.round(L / (h * 160 / 48))), step = L / N;
  for (let i = 0; i < N; i += SCREWS) {
    const k = Math.min(SCREWS, N - i), part = {w: 160 * k, h: 48, uv: [R.uv[0], R.uv[1], R.uv[0] + (R.uv[2] - R.uv[0]) * k / SCREWS, R.uv[3]]};
    s.sign(part, mad(a, d, step * (i + k / 2)), n, up, h, mat, step / (h * 160 / 48));
  }
}
/** A patch of treads, w × h metres (whole steps of 0.04 at scale 1): its middle, facing, up. */
export function tread(s, c, n, up, w, h, {mat = 'inkDark', scale = 1, sign = 'tread'} = {}) {
  n = norm(n);
  const R = SIGNS[sign], T = 0.32 * scale, x = norm(cross(up, n)), y = cross(n, x), nx = Math.ceil(w / T - 1e-6), ny = Math.ceil(h / T - 1e-6);
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
    const a = Math.min(T, w - i * T), b = Math.min(T, h - j * T), u = R.uv;
    s.sign({w: 320 * a / T, h: 320 * b / T, uv: [u[0], u[1], u[0] + (u[2] - u[0]) * a / T, u[1] + (u[3] - u[1]) * b / T]}, add(mad(c, x, -w / 2 + i * T + a / 2), mul(y, -h / 2 + j * T + b / 2)), n, y, b, mat);
  }
}

/** A tow hook. */
export function towHook(s, p, dir = 1, mat = 'accent') {
  const z = dir;
  s.small(() => {
    s.box('dark', add(p, [0, 0, -z * 0.02]), [0.09, 0.09, 0.05], 0.01);
    s.tube(mat, [add(p, [0, 0.02, 0]), add(p, [0, 0.03, z * 0.07]), add(p, [0, 0.0, z * 0.1]), add(p, [0, -0.035, z * 0.085]), add(p, [0, -0.045, z * 0.05])], 0.012, {seg: 6, bend: 0.02, k: 1});
  });
}

/** A number plate: centre, facing. */
export function numberPlate(s, p, d, up = [0, 1, 0], h = 0.1) {
  s.small(() => {
    d = norm(d); const r = norm(cross(up, d)), u = cross(d, r), w = h * 4.9;
    const at = (a, b) => add(mad(p, r, a), mul(u, b));
    s.panel('board', rrect(-w / 2, -h / 2, w / 2, h / 2, 0.012, 2).map(([a, b]) => at(a, b)), {out: d, t: 0.008, b: 0.002, lift: 0.004});
    s.sign(SIGNS.plate0, mad(p, d, 0.004), d, u, h * 0.72, 'plate');
  });
}

export {ngon, rounded, rrect, add, sub, mul, mad, cross, norm, dot, dist};
