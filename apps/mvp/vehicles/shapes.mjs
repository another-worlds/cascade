// Outlines and dashboard pieces for the vehicles: cutting a door out of a
// side, a strip body, a screen in its housing turned to the driver's eyes.
import {add, sub, mul, mad, dot, cross, norm, len, rounded, rrect, newell} from './solid.mjs';
import {SIGNS} from '../src/region/cars/signs.mjs';

/** A face and its mirror. */
export const both = (f) => [f, {...f, p: f.p.map((p) => [-p[0], p[1], p[2]]), out: f.out ? [-f.out[0], f.out[1], f.out[2]] : undefined, holes: f.holes?.map((h) => h.map((p) => [-p[0], p[1], p[2]]))}];

/** The part of a [z, y] outline above (or below) a level. */
export function clipY(poly, y, above) {
  const inP = (p) => (above ? p[1] >= y - 1e-9 : p[1] <= y + 1e-9);
  const out = [];
  poly.forEach((a, i) => {
    const b = poly[(i + 1) % poly.length];
    if (inP(a)) out.push(a);
    const s = (a[1] - y) * (b[1] - y);
    if (s < -1e-12) { const t = (y - a[1]) / (b[1] - a[1]); out.push([a[0] + (b[0] - a[0]) * t, y]); }
  });
  return out;
}
/** The outline above (below) a level as a path from its front crossing to its rear one. */
export function chain(poly, y, above) {
  const c = clipY(poly, y, above), n = c.length;
  const on = c.map((p, i) => [p, i]).filter(([p]) => Math.abs(p[1] - y) < 1e-6).sort((a, b) => a[0][0] - b[0][0]);
  const [i0, i1] = [on[0][1], on.at(-1)[1]];
  const walk = (d) => { const r = []; for (let i = i0; ; i = (i + d + n) % n) { r.push(c[i]); if (i === i1) break; } return r; };
  const a = walk(1), b = walk(-1);
  return a.length > b.length ? a : b;
}

/**
 * The rubber a door shuts against: a flat frame on the inside of the wall, over
 * the gap round the leaf, so that no light comes in there. door: the outline
 * [[u, h], …]; the wall stands at w = x up to the height y and leans in above it
 * by k a metre; t: its thickness. put(u, h, w): a point, n(k): the way inside.
 */
export function doorstop(s, door, {y, x, k, t}, put, n) {
  const d = t + 0.01, tilt = Math.hypot(1, k), ym = y - d * (tilt - 1) / k;
  const big = offsetPoly(door, -0.022), hole = offsetPoly(door, 0.026);
  s.into('int', () => s.small(() => {
    for (const up of [true, false]) {
      const W = (h) => (up ? x - (h - y) * k - d * tilt : x - d);
      s.panel('grip', [...chain(big, ym, up), ...chain(hole, ym, up).reverse()].map(([u, h]) => put(u, h, W(h))), {out: n(up ? k : 0), t: 0.02, b: 0.003, back: false});
    }
  }));
}
/** The same for a door in the right (g = 1) or the left side; its outline is [[z, y], …]. */
export const sidestop = (s, g, door, wall) => doorstop(s, door, wall, (z, y, w) => [g * w, y, z], (k) => [-g, -k, 0]);

/** An outline moved inward by f (a number or one per edge), its corners rounded by r. */
export function offsetPoly(pts, f, r = 0, seg = 3) {
  const flat = pts[0].length === 2;
  let to2 = (p) => p, to3 = (p) => p;
  if (!flat) {
    const n = newell(pts), u = norm(sub(pts[1], pts[0])), v = cross(n, u), o = pts[0];
    to2 = (p) => { const d = sub(p, o); return [dot(d, u), dot(d, v)]; };
    to3 = (p) => add(add(o, mul(u, p[0])), mul(v, p[1]));
  }
  const q = pts.map(to2), n = q.length;
  let A = 0;
  q.forEach((a, i) => { const b = q[(i + 1) % n]; A += a[0] * b[1] - b[0] * a[1]; });
  const g = A > 0 ? 1 : -1, F = (i) => (Array.isArray(f) ? f[(i + n) % n] : f);
  const out = q.map((v, i) => {
    const a = q[(i + n - 1) % n], b = q[(i + 1) % n];
    const e0 = [v[0] - a[0], v[1] - a[1]], e1 = [b[0] - v[0], b[1] - v[1]], l0 = Math.hypot(...e0), l1 = Math.hypot(...e1);
    const m0 = [-e0[1] / l0 * g, e0[0] / l0 * g], m1 = [-e1[1] / l1 * g, e1[0] / l1 * g];
    const c = m0[0] * m1[0] + m0[1] * m1[1], k = 1 - c * c, o0 = F(i - 1), o1 = F(i);
    if (k < 0.02) { const o = (o0 + o1) / 2; return [v[0] + m0[0] * o, v[1] + m0[1] * o]; }
    const x = (o0 - c * o1) / k, y = (o1 - c * o0) / k;
    return [v[0] + m0[0] * x + m1[0] * y, v[1] + m0[1] * x + m1[1] * y];
  });
  return (r ? rounded(out, r, seg) : out).map(to3);
}

/** Bands across x between the points of a profile [[z, y, half width, centre?], …]. */
export function strips(s, mat, prof, {b = 0.01, smooth = 24, out = [0, 1, 0], mats = null, t = 0} = {}) {
  const f = [];
  for (let i = 0; i + 1 < prof.length; i++) {
    const [z, y, h, c = 0] = prof[i], [z2, y2, h2, c2 = 0] = prof[i + 1];
    f.push({p: [[c - h, y, z], [c + h, y, z], [c2 + h2, y2, z2], [c2 - h2, y2, z2]], mat: mats?.[i] ?? mat, out: typeof out === 'function' ? out(i) : out});
  }
  s.hull(f, {b, t, smooth});
}

const D = Math.PI / 180;
/** The way from an eye at azimuth (right +) and elevation (down −), degrees. */
export const gazeDir = (az, el) => [Math.sin(az * D) * Math.cos(el * D), Math.sin(el * D), -Math.cos(az * D) * Math.cos(el * D)];

/**
 * A screen in its housing: at `d` metres from the eye, facing it (turn 1) or
 * facing back (turn 0). `hood`: how far its visor stands out over it.
 */
export function screenBox(s, id, {eye, az, el, d, w, h, hood = 0.04, turn = 1, rim = 0.016, deep = 0.045, mat = 'grip', keys = 0, tail = true, chin = null, pitch = 0.062}) {
  const g = gazeDir(az, el), c = mad(eye, g, d);
  const n = norm([-g[0] * turn, -g[1], -g[2]]);
  const x = norm(cross([0, 1, 0], n)), y = cross(n, x);
  const at = (a, b, z = 0) => add(add(mad(c, x, a), mul(y, b)), mul(n, z));
  const W = w / 2, H = h / 2;
  if (!s.fine) { s.panel('screenOff', [at(-W, -H), at(W, -H), at(W, H), at(-W, H)], {out: n}); return; }
  const o = rounded([[-W - rim, -H - rim], [W + rim, -H - rim], [W + rim, H + rim], [-W - rim, H + rim]], 0.018, 3);
  s.panel(mat, o.map(([a, b]) => at(a, b, 0.008)), {out: n, t: deep, b: 0.005, holes: [rrect(-W, -H, W, H, 0.006, 2).map(([a, b]) => at(a, b, 0.008))]});
  s.quad('screenOff', at(-W, -H, -0.001), at(W, -H, -0.001), at(W, H, -0.001), at(-W, H, -0.001), n);
  s.screen(id, at(0, 0, 0.0012), n, y, w, h);
  if (hood) {
    // The visor: a roof with short cheeks.
    const R = H + rim, L = W + rim + 0.006;
    const F = [
      {p: [at(-L, R, -0.03), at(L, R, -0.03), at(L, R + 0.004, hood), at(-L, R + 0.004, hood)], mat, out: y},
      {p: [at(-L, R, -0.03), at(-L, R + 0.004, hood), at(-L, -R * 0.2, 0.004), at(-L, -R, -0.03)], mat, out: mul(x, -1)},
      {p: [at(L, R, -0.03), at(L, R + 0.004, hood), at(L, -R * 0.2, 0.004), at(L, -R, -0.03)], mat, out: x},
    ];
    s.hull(F, {b: 0.008, t: 0.007, smooth: 8, inner: mat});
  }
  if (tail) {
    // Its back, tapering into the dash.
    const q = [at(-W - rim + 0.01, -H - rim + 0.01, -deep), at(W + rim - 0.01, -H - rim + 0.01, -deep), at(W + rim - 0.01, H + rim - 0.01, -deep), at(-W - rim + 0.01, H + rim - 0.01, -deep)];
    const r = [at(-W * 0.6, -H * 0.8, -deep - 0.09), at(W * 0.6, -H * 0.8, -deep - 0.09), at(W * 0.6, H * 0.3, -deep - 0.09), at(-W * 0.6, H * 0.3, -deep - 0.09)];
    s.hull([0, 1, 2, 3].map((i) => ({p: [q[i], q[(i + 1) % 4], r[(i + 1) % 4], r[i]], mat, out: sub(mul(add(q[i], q[(i + 1) % 4]), 0.5), at(0, 0, -deep))})), {b: 0.01});
  }
  if (chin) switches(s, at(0, -H - rim - 0.031, 0.006), n, chin, pitch, {up: y});
  for (let i = 0; i < keys; i++) s.box('inmetal', at(-W + w * (i + 0.5) / keys, -H - rim * 0.45, 0.009), [w / keys * 0.5, 0.006, 0.004], 0.0015);
}

/** A card on a small board that faces the eye, with a clip on top. */
export function card(s, {eye, az, el, d, h, item, paper = 'inink', ink = 'inkDark'}) {
  s.small(() => {
    const g = gazeDir(az, el), c = mad(eye, g, d), n = mul(g, -1), x = norm(cross([0, 1, 0], n)), y = cross(n, x), w = h * item.w / item.h;
    const at = (a, b, z = 0) => add(add(mad(c, x, a), mul(y, b)), mul(n, z));
    s.panel('dash', rrect(-w / 2 - 0.007, -h / 2 - 0.007, w / 2 + 0.007, h / 2 + 0.016, 0.008, 2).map(([a, b]) => at(a, b)), {out: n, t: 0.006, b: 0.002});
    s.sign(SIGNS.solid, at(0, 0, 0.0005), n, y, h, paper, w / h); s.sign(item, at(0, 0, 0.0005), n, y, h, ink);
    s.panel('inmetal', rrect(-0.022, h / 2 - 0.006, 0.022, h / 2 + 0.012, 0.004, 2).map(([a, b]) => at(a, b, 0.004)), {out: n, t: 0.004, b: 0.0015, back: false});
  });
}

const MARK = {swLight: 'iLamp', swEngine: 'iPower', swBrake: 'iPark', swWarn: 'warn'};
/** A row of toggles, each with its mark and its lamp: centre, facing, lamps' names. */
export function switches(s, c, n, lamps, pitch = 0.05, {r = 0.0045, up = [0, 1, 0]} = {}) {
  s.small(() => {
    n = norm(n);
    const x = norm(cross(up, n)), y = cross(n, x), N = lamps.length;
    const at = (a, b, z) => add(add(mad(c, x, a), mul(y, b)), mul(n, z));
    s.panel('dash', rrect(-N * pitch / 2, -0.03, N * pitch / 2, 0.036, 0.01, 2).map(([a, b]) => at(a, b, 0)), {out: n, t: 0.035, lift: 0.005, b: 0.003, back: false});
    lamps.forEach((l, i) => {
      const a = (i - (N - 1) / 2) * pitch;
      const b = a - 0.013;
      s.lathe('inmetal', [[0.0085, 0.0], [0.0085, 0.004], [0.0055, 0.0065], [0.004, 0.0065]], {p: at(b, -0.006, 0.005), d: n, seg: 12});
      s.tube('inmetal', [at(b, -0.006, 0.008), at(b, 0.002, 0.026)], (t) => r * (0.8 + t * 0.4), {seg: 7});
      s.panel(l, rrect(a - 0.024, 0.019, a + 0.024, 0.027, 0.003, 1).map(([p, q]) => at(p, q, 0.005)), {out: n, t: 0.003, lift: 0.0025, b: 0.0008, back: false});
      s.sign(SIGNS[MARK[l]], at(a + 0.012, -0.007, 0.005), n, y, 0.019, 'inink');
    });
  });
}
export {len};
