// The rock of «Тишина»: round uneven tunnels, cut faces, blocks, the blue
// marks that the old miners left. A tunnel is a rounded box swept along one
// axis; every point of every piece comes out of the wall by the same relief of
// space, so two pieces that meet agree. The colliders stay the plain boxes of
// mvp-region-places.json: the rock stands out of them by less than a hand.
import {PAT, lerp, clamp, mix, cuts, hash} from '../pieces.mjs';

const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const H = (x, y, z) => { let n = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 1440662683)) | 0; n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
function noise(x, y, z) {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z);
  let a = x - i, b = y - j, c = z - k;
  a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b); c = c * c * (3 - 2 * c);
  return lerp(lerp(lerp(H(i, j, k), H(i + 1, j, k), a), lerp(H(i, j + 1, k), H(i + 1, j + 1, k), a), b), lerp(lerp(H(i, j, k + 1), H(i + 1, j, k + 1), a), lerp(H(i, j + 1, k + 1), H(i + 1, j + 1, k + 1), a), b), c);
}
/** 0…1, how far the rock stands out at a point: broad swells, ridges left by the cutter, grain. */
export function relief(x, y, z) {
  const a = noise(x * 0.42, y * 0.5, z * 0.42), b = 1 - Math.abs(2 * noise(x * 0.95 + 9, y * 1.15, z * 0.95) - 1), c = noise(x * 2.7, y * 2.7 + 5, z * 2.7);
  return clamp(0.48 * a + 0.36 * b + 0.16 * c);
}

const N = 10;
/** Paints from the dark of the hollows to the light of what stands out. */
export const ramp = (a, b, o = {}) => Array.from({length: N}, (_, i) => ({c: mix(a, b, i / (N - 1)), r: 0.95, m: 0, p: PAT.rock, q: 0, g: 0, ...o}));

/**
 * A sheet of ni × nj points: `base(i, j)` → {p: the plain wall's point, w: the
 * way out of it, u, v, k: how rough}. `paints`: ten of them, by the relief.
 */
function sheet(K, ni, nj, base, paints, skip = null) {
  const b = K.buf('solid'), id = new Int32Array(ni * nj), keep = K.paint, e = 0.12, pos = [];
  for (let i = 0; i < ni; i++) for (let j = 0; j < nj; j++) {
    const q = base(i, j), [x, y, z] = q.p, w = q.w, k = q.k;
    const r = relief(x, y, z), d = k * r;
    const gx = k * (relief(x + e, y, z) - r) / e, gy = k * (relief(x, y + e, z) - r) / e, gz = k * (relief(x, y, z + e) - r) / e, gw = gx * w[0] + gy * w[1] + gz * w[2];
    let nx = w[0] - (gx - w[0] * gw), ny = w[1] - (gy - w[1] * gw), nz = w[2] - (gz - w[2] * gw);
    const l = Math.hypot(nx, ny, nz); nx /= l; ny /= l; nz /= l;
    const P = q.paints ?? paints;
    K.paint = P[Math.max(0, Math.min(N - 1, Math.floor((r * 1.25 - 0.12) * N)))];
    const at = [x + w[0] * d, y + w[1] * d, z + w[2] * d];
    pos.push(at);
    id[i * nj + j] = K.v(b, at[0], at[1], at[2], nx, ny, nz, q.u, q.v);
  }
  K.paint = keep;
  // Which way round the corners go: by the first cell that has a size.
  let sign = 0;
  for (let i = 0; i + 1 < ni && !sign; i++) for (let j = 0; j + 1 < nj && !sign; j++) {
    const a = pos[i * nj + j], p = pos[(i + 1) * nj + j], q = pos[i * nj + j + 1], w = base(i, j).w;
    const s = [p[0] - a[0], p[1] - a[1], p[2] - a[2]], t = [q[0] - a[0], q[1] - a[1], q[2] - a[2]];
    const c = (s[1] * t[2] - s[2] * t[1]) * w[0] + (s[2] * t[0] - s[0] * t[2]) * w[1] + (s[0] * t[1] - s[1] * t[0]) * w[2];
    if (Math.abs(c) > 1e-5) sign = Math.sign(c);
  }
  for (let i = 0; i + 1 < ni; i++) for (let j = 0; j + 1 < nj; j++) {
    if (skip?.(i, j)) continue;
    const a = id[i * nj + j], p = id[(i + 1) * nj + j], q = id[(i + 1) * nj + j + 1], r = id[i * nj + j + 1];
    if (sign > 0) { K.tri(b, a, p, q); K.tri(b, a, q, r); } else { K.tri(b, a, q, p); K.tri(b, a, r, q); }
  }
}

/** The edge of a rounded box from the floor's left end round: {u, v, n: the way out of the room, a: metres along, part}. */
function profile(c0, c1, y0, y1, r, rf, st, vs = []) {
  const out = []; let a = 0;
  const push = (u, v, nu, nv, part) => { const p = out.at(-1); if (p) { const d = Math.hypot(u - p.u, v - p.v); if (d < 1e-4) return; a += d; } out.push({u, v, nu, nv, a, part}); };
  const arc = (cu, cv, q, f0, part, n) => { for (let i = 1; i < n; i++) { const f = (f0 + 90 * i / n) * Math.PI / 180; push(cu + Math.cos(f) * q, cv + Math.sin(f) * q, Math.cos(f), Math.sin(f), part); } };
  const nr = Math.max(2, Math.round(r * 1.571 / st) + 1), nf = 2, cu = cuts(c0 + rf, c1 - rf, st), wall = cuts(y0 + rf, y1 - r, st, vs), top = cuts(c0 + r, c1 - r, st);
  cu.forEach((u) => push(u, y0, 0, -1, 'floor'));
  arc(c1 - rf, y0 + rf, rf, -90, 'foot', nf); wall.forEach((v) => push(c1, v, 1, 0, 'hi'));
  arc(c1 - r, y1 - r, r, 0, 'arch', nr); [...top].reverse().forEach((u) => push(u, y1, 0, 1, 'top'));
  arc(c0 + r, y1 - r, r, 90, 'arch', nr); [...wall].reverse().forEach((v) => push(c0, v, -1, 0, 'lo'));
  arc(c0 + rf, y0 + rf, rf, 180, 'foot', nf);
  push(c0 + rf, y0, 0, -1, 'floor');
  return out;
}

/**
 * A tunnel of rock. ax: 'x' | 'z' the way it goes from s[0] to s[1]; c: its
 * sides across; y: floor and ceiling. `holes`: [{part: 'lo' | 'hi', s: [a, b],
 * y: [a, b]}] doors and branches; `calm`: [{min, max, w}] where the wall must
 * be plain (ore faces, frames). → {at(side, s, v)}: a point on its wall.
 */
export function tunnel(K, {ax = 'z', s, c, y, r = 0.9, rf = 0.22, bump = 0.16, floor = 0.03, step = 0.6, paints, ground, holes = [], calm = []}) {
  const pr = profile(c[0], c[1], y[0], y[1], r, rf, step, holes.flatMap((h) => h.y));
  const ss = cuts(s[0], s[1], step, holes.flatMap((h) => h.s)), n = pr.length;
  const P3 = (u, v, q) => (ax === 'z' ? [u, v, q] : [q, v, u]), W3 = (u, v) => (ax === 'z' ? [u, v, 0] : [0, v, u]);
  const rough = (p, k) => { for (const q of calm) { let d = 0; for (let i = 0; i < 3; i++) d += Math.max(q.min[i] - p[i], 0, p[i] - q.max[i]) ** 2; k *= smooth(0, q.w ?? 0.6, Math.sqrt(d)); } return k; };
  sheet(K, ss.length, n, (i, j) => {
    const q = pr[j], p = P3(q.u, q.v, ss[i]), low = q.part === 'floor';
    return {p, w: W3(-q.nu, -q.nv), u: ss[i], v: q.a, k: low ? floor : rough(p, bump * (q.part === 'foot' ? 0.7 : 1)), paints: low ? ground : null};
  }, paints, (i, j) => {
    const a = pr[j], b = pr[j + 1], ms = (ss[i] + ss[i + 1]) / 2, mv = (a.v + b.v) / 2;
    return holes.some((h) => (a.part === h.part || b.part === h.part || (a.part === 'foot' && Math.sign(a.nu) === (h.part === 'hi' ? 1 : -1))) && ms > h.s[0] && ms < h.s[1] && mv > h.y[0] - 0.3 && mv < h.y[1]);
  });
  const side = {lo: [c[0], 1], hi: [c[1], -1]};
  return {
    ax, s, c, y,
    /** A point on a side wall `o` metres off the rock, and the way out of it. */
    at(part, q, v, o = 0.014) { const [u, w] = side[part], p = P3(u, v, q), k = rough(p, bump) * relief(...p) + o; return ax === 'z' ? [p[0] + w * k, v, q] : [q, v, p[2] + w * k]; },
    out(part) { const w = side[part][1]; return ax === 'z' ? [w, 0, 0] : [0, 0, w]; },
  };
}

/** A flat face of rock across `ax` (0 x, 2 z) at `c`, looking along `s`; u, v: its ranges; holes: rectangles {u0, u1, v0, v1}. */
export function wall(K, {ax, s, c, u, v, holes = [], bump = 0.16, step = 0.6, paints}) {
  const us = cuts(u[0], u[1], step, holes.flatMap((h) => [h.u0, h.u1])), vs = cuts(v[0], v[1], step, holes.flatMap((h) => [h.v0, h.v1])), w = [0, 0, 0]; w[ax] = s;
  const calm = (a, b) => { let k = 1; for (const h of holes) k *= smooth(0.06, 0.6, Math.hypot(Math.max(h.u0 - a, 0, a - h.u1), Math.max(h.v0 - b, 0, b - h.v1))); return k; };
  sheet(K, us.length, vs.length, (i, j) => ({p: ax === 0 ? [c, vs[j], us[i]] : [us[i], vs[j], c], w, u: us[i], v: vs[j], k: bump * calm(us[i], vs[j])}), paints, (i, j) => { const a = (us[i] + us[i + 1]) / 2, b = (vs[j] + vs[j + 1]) / 2; return holes.some((h) => a > h.u0 && a < h.u1 && b > h.v0 && b < h.v1); });
}
/** A flat sheet of rock that looks up (s 1) or down (−1) at `y`. */
export function slab(K, {x, z, y, s = 1, bump = 0.08, step = 0.6, paints}) {
  const us = cuts(x[0], x[1], step), vs = cuts(z[0], z[1], step);
  sheet(K, us.length, vs.length, (i, j) => ({p: [us[i], y, vs[j]], w: [0, s, 0], u: us[i], v: vs[j], k: bump}), paints);
}

/** A block of rock in a box: rounded corners, uneven sides; `flat`: the top is to be stood on. */
export function boulder(K, a, b, {rho = 0.3, bump = 0.16, flat = false, step = 0.4, paints, faces = 'NSEWT'}) {
  const g = [0, 1, 2].map((i) => Math.min(rho, (b[i] - a[i]) * 0.42)), lo = a.map((v, i) => v + g[i]), hi = b.map((v, i) => v - g[i]);
  for (const [f, ax, s] of [['W', 0, -1], ['E', 0, 1], ['B', 1, -1], ['T', 1, 1], ['N', 2, -1], ['S', 2, 1]]) {
    if (!faces.includes(f)) continue;
    const iu = ax === 0 ? 2 : 0, iv = ax === 1 ? 2 : 1, us = cuts(a[iu], b[iu], step, [lo[iu], hi[iu]]), vs = cuts(a[iv], b[iv], step, [lo[iv], hi[iv]]);
    sheet(K, us.length, vs.length, (i, j) => {
      const p = [0, 0, 0]; p[ax] = s > 0 ? b[ax] : a[ax]; p[iu] = us[i]; p[iv] = vs[j];
      const n = p.map((v, q) => clamp(v, lo[q], hi[q])), d = p.map((v, q) => v - n[q]);
      if (!faces.includes('B') && p[1] < lo[1]) d[1] = 0;
      const l = Math.hypot(...d) || 1, w = d.map((v) => v / l), top = flat && w[1] > 0.6;
      const q = n.map((v, t) => v + w[t] * g[t]);
      if (!faces.includes('B') && p[1] < lo[1]) q[1] = p[1];
      // Out of the block by the relief less its middle, never over the box.
      return {p: q.map((v, t) => v - w[t] * (top ? 0 : bump)), w, u: us[i], v: vs[j], k: top ? 0 : bump};
    }, paints);
  }
}

/** A stroke of paint on a tunnel's wall from [s, v] to [s, v], `w` wide. */
export function stroke(K, T, part, a, b, w = 0.07) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(L / 0.1)), q = [-(b[1] - a[1]) / L * w / 2, (b[0] - a[0]) / L * w / 2], out = T.out(part);
  let prev = null;
  for (let i = 0; i <= n; i++) {
    const t = i / n, m = [lerp(a[0], b[0], t), lerp(a[1], b[1], t)], e = 0.75 + 0.5 * hash(m[0] * 7, m[1] * 9);
    const row = [T.at(part, m[0] + q[0] * e, m[1] + q[1] * e), T.at(part, m[0] - q[0] * e, m[1] - q[1] * e)];
    if (prev) K.quad([prev[0], row[0], row[1], prev[1]], out);
    prev = row;
  }
}
/** The miners' arrow: `dir` 1 along the axis, −1 back. */
export function arrow(K, T, part, s, v, dir, k = 1) {
  stroke(K, T, part, [s - 0.36 * dir * k, v], [s + 0.36 * dir * k, v], 0.075 * k);
  for (const e of [-1, 1]) stroke(K, T, part, [s + 0.38 * dir * k, v], [s + 0.1 * dir * k, v + 0.21 * e * k], 0.075 * k);
}

/** A steel arch in a tunnel at `s`: a pipe that follows the rounded box, feet on plates. */
export function arch(K, {ax = 'z', c, y, r}, s, {d = 0.1, t = 0.055, seg = 8, foot = true} = {}) {
  const P = (u, v) => (ax === 'z' ? [u, v, s] : [s, v, u]), q = r - d, pts = [P(c[0] + d, y[0])];
  for (let i = 0; i <= 4; i++) { const f = Math.PI - Math.PI / 2 * i / 4; pts.push(P(c[0] + r + Math.cos(f) * q, y[1] - r + Math.sin(f) * q)); }
  for (let i = 0; i <= 4; i++) { const f = Math.PI / 2 - Math.PI / 2 * i / 4; pts.push(P(c[1] - r + Math.cos(f) * q, y[1] - r + Math.sin(f) * q)); }
  pts.push(P(c[1] - d, y[0]));
  K.tube(pts, t, seg);
  if (foot) for (const u of [c[0] + d, c[1] - d]) { const p = P(u, y[0]); K.box([p[0] - 0.12, y[0], p[2] - 0.12], [p[0] + 0.12, y[0] + 0.03, p[2] + 0.12]); }
}

/** Two rails with sleepers along an axis; ends may hang over a drop. */
export function rails(K, {ax = 'z', from, to, c, y, gauge = 0.6, hang = [0, 0]}, {rail = {c: 0x7b8790, r: 0.35, m: 0.6}, wood = {c: 0x3a3530, r: 0.9, m: 0}} = {}) {
  const B = (u0, y0, s0, u1, y1, s1) => (ax === 'z' ? K.box([u0, y0, s0], [u1, y1, s1], {faces: 'NSEWT'}) : K.box([s0, y0, u0], [s1, y1, u1], {faces: 'NSEWT'}));
  K.set(wood);
  for (let s = from + 0.4; s < to - 0.1; s += 0.82) B(c - gauge / 2 - 0.2, y, s - 0.08, c + gauge / 2 + 0.2, y + 0.022, s + 0.08);
  K.set(rail);
  for (const e of [-1, 1]) {
    const u = c + e * gauge / 2;
    B(u - 0.024, y + 0.02, from, u + 0.024, y + 0.085, to); B(u - 0.05, y + 0.018, from, u + 0.05, y + 0.03, to);
    for (const [k, at, s] of [[hang[0], from, -1], [hang[1], to, 1]]) {
      if (!k) continue;
      const m = k * (0.8 + 0.3 * e * s), p = 0.5; // the torn end bends down over the drop
      const mid = [u, y + 0.055 - Math.sin(p) * m / 2, at + s * Math.cos(p) * m / 2];
      K.slab(ax === 'z' ? mid : [mid[2], mid[1], mid[0]], ax === 'z' ? [0.048, 0.065, m] : [m, 0.065, 0.048], ax === 'z' ? {pitch: s * p} : {roll: -s * p});
    }
  }
}
