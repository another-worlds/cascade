// A small modeller for hard surfaces, for the vehicles (make.mjs): boxes,
// shells of flat faces with openings, panels, lathes and tubes, all with cut
// edges. An edge is one strip of triangles whose normals run from one face to
// the other, so it reads as a round edge under the hard sun and costs little.
//
// Everything is written in the vehicle's own metres in its rest pose; a part
// that moves belongs to a node (`at`). `detail` 0 is the full model, 1 the
// simple one (no cut edges, no small parts, dark glass), 2 a few boxes.
import * as THREE from 'three';

const {abs, hypot, min, max, cos, sin, PI, sqrt} = Math;
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
export const mad = (a, b, k) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const len = (a) => hypot(a[0], a[1], a[2]);
export const norm = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const dist = (a, b) => len(sub(a, b));
const D2R = PI / 180;

/** The normal of a polygon (Newell), not oriented by anything but its winding. */
export function newell(p) {
  let x = 0, y = 0, z = 0;
  for (let i = 0; i < p.length; i++) {
    const a = p[i], b = p[(i + 1) % p.length];
    x += (a[1] - b[1]) * (a[2] + b[2]); y += (a[2] - b[2]) * (a[0] + b[0]); z += (a[0] - b[0]) * (a[1] + b[1]);
  }
  return norm([x, y, z]);
}

/** The point with given x and y (or any two axes) on the plane of a, b, c. */
export function onPlane(a, b, c, p, axis = 2) {
  const n = newell([a, b, c]);
  const q = p.slice();
  q[axis] = 0;
  q[axis] = (dot(n, a) - dot(n, q)) / n[axis];
  return q;
}

/** A 2D polygon with its corners rounded: r a number or one per corner. */
export function rounded(poly, r, seg = 3) {
  const out = [];
  const n = poly.length;
  for (let i = 0; i < n; i++) {
    const p = poly[i], a = poly[(i + n - 1) % n], b = poly[(i + 1) % n];
    const rr = Array.isArray(r) ? r[i] : r;
    if (!rr) { out.push(p.slice()); continue; }
    const da = [a[0] - p[0], a[1] - p[1]], db = [b[0] - p[0], b[1] - p[1]];
    const la = hypot(...da), lb = hypot(...db);
    da[0] /= la; da[1] /= la; db[0] /= lb; db[1] /= lb;
    const c = da[0] * db[0] + da[1] * db[1];
    const half = Math.acos(max(-1, min(1, c))) / 2;
    const t = min(rr / Math.tan(half), la * 0.49, lb * 0.49);
    const R = t * Math.tan(half);
    const bis = [da[0] + db[0], da[1] + db[1]], bl = hypot(...bis);
    if (bl < 1e-6) { out.push(p.slice()); continue; }
    const cd = hypot(t, R);
    const o = [p[0] + bis[0] / bl * cd, p[1] + bis[1] / bl * cd];
    const p0 = [p[0] + da[0] * t, p[1] + da[1] * t], p1 = [p[0] + db[0] * t, p[1] + db[1] * t];
    let a0 = Math.atan2(p0[1] - o[1], p0[0] - o[0]), a1 = Math.atan2(p1[1] - o[1], p1[0] - o[0]);
    while (a1 - a0 > PI) a1 -= 2 * PI;
    while (a1 - a0 < -PI) a1 += 2 * PI;
    for (let k = 0; k <= seg; k++) { const w = a0 + (a1 - a0) * k / seg; out.push([o[0] + cos(w) * R, o[1] + sin(w) * R]); }
  }
  return out;
}
export const rect2 = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
export const rrect = (x0, y0, x1, y1, r = 0, seg = 3) => (r ? rounded(rect2(x0, y0, x1, y1), r, seg) : rect2(x0, y0, x1, y1));
export const ngon = (cx, cy, r, n = 24, a0 = 0) => Array.from({length: n}, (_, i) => [cx + cos(a0 + i / n * 2 * PI) * r, cy + sin(a0 + i / n * 2 * PI) * r]);

/**
 * A flat polygon with holes in triangles. The first cut leaves long thin ones;
 * the light is kept at the corners, and such a sliver would carry it across a
 * shaded place as a bright line. So diagonals are swapped until the triangles
 * are as stout as these corners allow (Delaunay's rule).
 */
function triangles(ring, hs) {
  const V2 = (p) => new THREE.Vector2(p[0], p[1]), T = THREE.ShapeUtils.triangulateShape(ring.map(V2), hs.map((h) => h.map(V2)));
  const P = [...ring, ...hs.flat()], S = (a, b, c) => (P[b][0] - P[a][0]) * (P[c][1] - P[a][1]) - (P[b][1] - P[a][1]) * (P[c][0] - P[a][0]);
  const cot = (a, b, c) => ((P[a][0] - P[c][0]) * (P[b][0] - P[c][0]) + (P[a][1] - P[c][1]) * (P[b][1] - P[c][1])) / max(1e-12, abs(S(a, b, c)));
  for (const t of T) if (S(...t) < 0) t.reverse();
  for (let pass = 0, swapped = 1; swapped && pass < 60; pass++) {
    swapped = 0;
    const edges = new Map(), moved = new Set();
    T.forEach((t, i) => { for (let k = 0; k < 3; k++) { const a = t[k], b = t[(k + 1) % 3], q = a < b ? `${a},${b}` : `${b},${a}`; if (edges.has(q)) edges.get(q).push(i, k); else edges.set(q, [i, k]); } });
    for (const e of edges.values()) {
      if (e.length !== 4 || moved.has(e[0]) || moved.has(e[2])) continue;
      const [i, k, j, l] = e, a = T[i][k], b = T[i][(k + 1) % 3], c = T[i][(k + 2) % 3], d = T[j][(l + 2) % 3];
      if (cot(a, b, c) + cot(a, b, d) > -1e-9 || S(c, a, d) < 1e-9 || S(c, d, b) < 1e-9) continue;
      T[i] = [c, a, d]; T[j] = [c, d, b]; moved.add(i).add(j); swapped++;
    }
  }
  return T;
}

const area2 = (p) => { let s = 0; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; s += a[0] * b[1] - b[0] * a[1]; } return s / 2; };

/** Move every edge of a closed 2D polygon to its left by d (one number or one per edge i → i+1). */
function offset2(p, d) {
  const n = p.length, out = [];
  const D = (i) => (Array.isArray(d) ? d[(i + n) % n] : d);
  for (let i = 0; i < n; i++) {
    const a = p[(i + n - 1) % n], v = p[i], b = p[(i + 1) % n];
    const e0 = [v[0] - a[0], v[1] - a[1]], e1 = [b[0] - v[0], b[1] - v[1]];
    const l0 = hypot(...e0) || 1e-9, l1 = hypot(...e1) || 1e-9;
    const m0 = [-e0[1] / l0, e0[0] / l0], m1 = [-e1[1] / l1, e1[0] / l1];
    out.push(corner2(v, m0, m1, D(i - 1), D(i)));
  }
  return out;
}
function corner2(v, m0, m1, o0, o1) {
  const c = m0[0] * m1[0] + m0[1] * m1[1], k = 1 - c * c;
  if (k < 0.02) { const o = (o0 + o1) / 2; return c > 0 ? [v[0] + m0[0] * o, v[1] + m0[1] * o] : v.slice(); }
  const a = (o0 - c * o1) / k, b = (o1 - c * o0) / k;
  return [v[0] + m0[0] * a + m1[0] * b, v[1] + m0[1] * a + m1[1] * b];
}

export class Solid {
  /** mats: names of surfaces → numbers; a name not there stops the build. */
  constructor(mats, detail = 0) {
    this.mats = mats; this.detail = detail; this.fine = detail === 0;
    this.nodes = [{name: 'root', parent: null, pos: [0, 0, 0]}];
    this.byName = {root: 0};
    this.layers = {};
    this.cur = 0; this.layer = 'ext';
    this.M = new THREE.Matrix4(); this.N = new THREE.Matrix3(); this.flip = false;
    this.stack = [];
    this.screens = [];
    this.meta = {};
  }

  // ---- where things go

  /** A moving part: its joint `pos` in the vehicle's metres, `q` its rest turn [x, y, z, w]. */
  node(name, parent, pos, extra = {}) {
    if (this.byName[name] === undefined) { this.byName[name] = this.nodes.length; this.nodes.push({name, parent, pos: pos.map((v) => +v), ...extra}); }
    return name;
  }
  /** Draw `fn` as part of a node (and a layer). */
  at(name, fn, layer = null) {
    if (this.byName[name] === undefined) throw new Error(`no node ${name}`);
    const was = this.cur, wl = this.layer;
    this.cur = this.byName[name]; if (layer) this.layer = layer;
    fn();
    this.cur = was; this.layer = wl;
  }
  into(layer, fn) { const w = this.layer; this.layer = layer; fn(); this.layer = w; }
  /** Small parts: only in the full model. */
  small(fn) { if (this.fine) fn(); }
  /** Not in the far model. */
  mid(fn) { if (this.detail < 2) fn(); }

  with(m, fn) {
    const M = this.M, N = this.N, F = this.flip;
    this.M = M.clone().multiply(m); this.N = new THREE.Matrix3().getNormalMatrix(this.M); this.flip = this.M.determinant() < 0;
    fn();
    this.M = M; this.N = N; this.flip = F;
  }
  /** Move, turn (Euler degrees) and scale what `fn` draws. */
  place(pos, rot, fn, scale = 1) {
    const r = rot ? new THREE.Euler(rot[0] * D2R, rot[1] * D2R, rot[2] * D2R, 'YXZ') : new THREE.Euler();
    this.with(new THREE.Matrix4().compose(new THREE.Vector3(...pos), new THREE.Quaternion().setFromEuler(r), new THREE.Vector3(scale, scale, scale)), fn);
  }
  /** Both sides: fn(1) as written, fn(−1) mirrored in x. */
  sides(fn) {
    fn(1);
    this.with(new THREE.Matrix4().makeScale(-1, 1, 1), () => fn(-1));
  }
  /** Where a local point is in the vehicle now. */
  world(p) { const v = new THREE.Vector3(...p).applyMatrix4(this.M); return [v.x, v.y, v.z]; }
  dir(p) { const v = new THREE.Vector3(...p).applyMatrix3(this.N).normalize(); return [v.x, v.y, v.z]; }

  // ---- triangles

  out() {
    return this.layers[this.layer] ??= {pos: [], nor: [], mat: [], node: [], uv: []};
  }
  tri(mat, a, b, c, na, nb, nc, ua, ub, uc) {
    const id = this.mats[mat];
    if (id === undefined) throw new Error(`no surface ${mat}`);
    if (this.flip) { [b, c] = [c, b]; [nb, nc] = [nc, nb]; [ub, uc] = [uc, ub]; }
    const o = this.out();
    const v = new THREE.Vector3();
    for (const p of [a, b, c]) { v.set(p[0], p[1], p[2]).applyMatrix4(this.M); o.pos.push(v.x, v.y, v.z); }
    for (const n of [na, nb, nc]) { v.set(n[0], n[1], n[2]).applyMatrix3(this.N).normalize(); o.nor.push(v.x, v.y, v.z); }
    o.mat.push(id); o.node.push(this.cur);
    if (ua) o.uv.push(...ua, ...ub, ...uc); else o.uv.push(0, 0, 0, 0, 0, 0);
  }
  /** A triangle turned so that its front looks along `n`. */
  face(mat, a, b, c, na, nb, nc) {
    const g = cross(sub(b, a), sub(c, a));
    if (len(g) < 1e-10) return;
    const s = add(add(na, nb), nc);
    if (dot(g, s) < 0) this.tri(mat, a, c, b, na, nc, nb); else this.tri(mat, a, b, c, na, nb, nc);
  }
  quad(mat, a, b, c, d, na, nb = na, nc = na, nd = na) {
    this.face(mat, a, b, c, na, nb, nc);
    this.face(mat, a, c, d, na, nc, nd);
  }

  // ---- shapes

  /** A box with cut edges: centre, size, cut, turn (Euler degrees). */
  box(mat, c, size, b = 0.008, rot = null) {
    if (rot) { this.place(c, rot, () => this.box(mat, [0, 0, 0], size, b)); return; }
    const h = size.map((s) => s / 2);
    if (!this.fine || min(...size) < 0.0125) b = 0;
    b = min(b, h[0] * 0.8, h[1] * 0.8, h[2] * 0.8);
    const P = (s, axis) => [0, 1, 2].map((k) => c[k] + s[k] * (k === axis ? h[k] : h[k] - b));
    const A = (axis, s) => { const n = [0, 0, 0]; n[axis] = s; return n; };
    const S = [-1, 1];
    for (let a = 0; a < 3; a++) for (const sa of S) {
      const u = (a + 1) % 3, w = (a + 2) % 3;
      const pt = (su, sw) => { const s = [0, 0, 0]; s[a] = sa; s[u] = su; s[w] = sw; return P(s, a); };
      this.quad(mat, pt(-1, -1), pt(1, -1), pt(1, 1), pt(-1, 1), A(a, sa));
    }
    if (b <= 0) return;
    for (let a = 0; a < 3; a++) for (let e = a + 1; e < 3; e++) {
      const w = 3 - a - e;
      for (const sa of S) for (const se of S) {
        const s0 = [0, 0, 0], s1 = [0, 0, 0];
        s0[a] = s1[a] = sa; s0[e] = s1[e] = se; s0[w] = -1; s1[w] = 1;
        this.quad(mat, P(s0, a), P(s1, a), P(s1, e), P(s0, e), A(a, sa), A(a, sa), A(e, se), A(e, se));
      }
    }
    for (const x of S) for (const y of S) for (const z of S) {
      const s = [x, y, z];
      this.face(mat, P(s, 0), P(s, 1), P(s, 2), A(0, x), A(1, y), A(2, z));
    }
  }
  /** A box between two corners. */
  span(mat, lo, hi, b = 0.008) {
    this.box(mat, [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2], [abs(hi[0] - lo[0]), abs(hi[1] - lo[1]), abs(hi[2] - lo[2])], b);
  }

  /**
   * A flat panel of thickness t: `pts` in space (a flat polygon), `out` the side
   * it faces, holes, cut front edges `b`. inner: the back's surface, rim: the
   * edge's. Its front lies in the given plane.
   */
  panel(mat, pts, {out, holes = [], t = 0.03, b = 0.006, inner = null, rim = null, back = true, lift = 0} = {}) {
    let n = newell(pts);
    if (out && dot(n, out) < 0) n = mul(n, -1);
    const o = mad(pts[0], n, lift);
    const u = norm(sub(pts[1], pts[0])), v = cross(n, u);
    const to2 = (p) => { const d = sub(p, pts[0]); return [dot(d, u), dot(d, v)]; };
    const to3 = (p, z = 0) => add(add(add(o, mul(u, p[0])), mul(v, p[1])), mul(n, z));
    let ring = pts.map(to2); if (area2(ring) < 0) ring.reverse();
    if (!this.fine) { this.flat(mat, ring, [], (p) => to3(p, 0), n); return; }
    const hs = holes.map((h) => { const q = h.map(to2); if (area2(q) > 0) q.reverse(); return q; });
    this.plate(mat, ring, hs, {to3, n, u, v, t, b, inner, rim, back});
  }
  /** The body of a panel in its own plane: ring counter-clockwise, holes clockwise. */
  plate(mat, ring, hs, {to3, n, u, v, t, b, inner, rim, back}) {
    const ring1 = b ? offset2(ring, b) : ring;
    const hs1 = hs.map((h) => (b ? offset2(h, b) : h));
    this.flat(mat, ring1, hs1, (p) => to3(p, 0), n);
    if (back) this.flat(inner ?? mat, ring, hs, (p) => to3(p, -t), mul(n, -1));
    for (const [p, q] of [[ring, ring1], ...hs.map((h, i) => [h, hs1[i]])]) this.rim(rim ?? mat, mat, p, q, to3, n, u, v, b, t);
  }
  /** The edge of a ring: the cut from the front and the wall to the back. */
  rim(mat, bevelMat, p, q, to3, n, u, v, b, t) {
    const k = p.length;
    const en = p.map((a, i) => { const c = p[(i + 1) % k]; const d = [c[0] - a[0], c[1] - a[1]], l = hypot(...d) || 1; return norm(add(mul(u, d[1] / l), mul(v, -d[0] / l))); });
    const vn = (i, e) => { // the wall's normal at corner i on edge e: joined over small turns
      const o = e === i ? (i + k - 1) % k : i;
      return dot(en[e], en[o]) > 0.75 ? norm(add(en[e], en[o])) : en[e];
    };
    for (let i = 0; i < k; i++) {
      const j = (i + 1) % k;
      const ni = vn(i, i), nj = vn(j, i);
      if (b) this.quad(bevelMat, to3(q[i], 0), to3(q[j], 0), to3(p[j], -b), to3(p[i], -b), n, n, nj, ni);
      if (t > b) this.quad(mat, to3(p[i], -b), to3(p[j], -b), to3(p[j], -t), to3(p[i], -t), ni, nj, nj, ni);
    }
  }
  /** A flat polygon with holes, in 2D, put in space by to3. */
  flat(mat, ring, hs, to3, n) {
    const tris = triangles(ring, hs);
    const all = [...ring, ...hs.flat()].map(to3);
    for (const [a, b, c] of tris) this.face(mat, all[a], all[b], all[c], n, n, n);
  }

  /**
   * A shell of flat faces: [{p: [points], mat, inner?, holes?: [[points]], skip?}].
   * inside: a point (or a function face → point) the faces look away from; or
   * a face's own `out`. b: the cut of the edges between faces, t: the
   * thickness (0: only the outside), smooth: edges flatter than this many
   * degrees are drawn as a curve.
   */
  hull(faces, {inside = [0, 1, 0], b = 0.015, t = 0, bb = 0.004, smooth = 22, inner = null} = {}) {
    if (!this.fine) { t = 0; bb = 0; if (this.detail) b = 0; }
    const ids = new Map(), P = [];
    const id = (p) => { const k = p.map((x) => Math.round(x * 5000)).join(); if (!ids.has(k)) { ids.set(k, P.length); P.push(p); } return ids.get(k); };
    const F = faces.map((f) => {
      let v = f.p.map(id).filter((x, i, a) => x !== a[(i + 1) % a.length]);
      let n = newell(v.map((i) => P[i]));
      const c = mul(v.reduce((s, i) => add(s, P[i]), [0, 0, 0]), 1 / v.length);
      const out = f.out ?? sub(c, typeof inside === 'function' ? inside(f) : inside);
      if (dot(n, out) < 0) { v = v.slice().reverse(); n = mul(n, -1); }
      return {...f, v, n};
    });
    const edge = new Map();
    F.forEach((f, i) => f.v.forEach((a, k) => edge.set(a + '>' + f.v[(k + 1) % f.v.length], i)));
    const cosS = cos(smooth * D2R);
    const nb = (f, k) => { const a = f.v[k], c = f.v[(k + 1) % f.v.length]; const j = edge.get(c + '>' + a); return j === undefined ? null : F[j]; };
    // The normal of each corner: joined over smooth edges.
    const at = new Map(); // vertex → faces there
    F.forEach((f) => f.v.forEach((a) => { if (!at.has(a)) at.set(a, []); at.get(a).push(f); }));
    const cornerN = (f, a) => {
      const group = new Set([f]), q = [f];
      while (q.length) {
        const g = q.pop(), k = g.v.indexOf(a), m = g.v.length;
        for (const h of [nb(g, k), nb(g, (k + m - 1) % m)]) if (h && !group.has(h) && dot(g.n, h.n) > cosS) { group.add(h); q.push(h); }
      }
      let s = [0, 0, 0];
      for (const g of group) s = add(s, g.n);
      return norm(s);
    };
    const inset = new Map(); // face → its inset corners
    for (const f of F) {
      const m = f.v.length;
      const u = norm(sub(P[f.v[1]], P[f.v[0]])), v = cross(f.n, u), o = P[f.v[0]];
      const ring = f.v.map((i) => { const d = sub(P[i], o); return [dot(d, u), dot(d, v)]; });
      const d = f.v.map((_, k) => { const g = nb(f, k); return g ? (dot(f.n, g.n) > cosS ? 0 : b) : (t ? bb : 0); });
      const q = offset2(ring, d);
      Object.assign(f, {u, w: v, o, ring, q, cut: d, N: f.v.map((a) => cornerN(f, a)), m});
      f.to3 = (p, z = 0) => add(add(add(o, mul(u, p[0])), mul(v, p[1])), mul(f.n, z));
      f.Q = q.map((p) => f.to3(p));
      // The rim of an open edge ends where a cut edge crosses it.
      const open = offset2(ring, d.map((x, k) => (nb(f, k) ? x : 0)));
      f.E = f.v.map((a, k) => (at.get(a).length === 2 ? f.to3(open[k], -bb) : mad(P[a], f.n, -bb)));
      inset.set(f, f.Q);
    }
    // Inner corners.
    const inP = t ? P.map((p, i) => add(p, inward((at.get(i) ?? []).map((f) => f.n), t))) : null;
    for (const f of F) {
      if (f.skip) continue;
      const mat = f.mat;
      const hs = this.fine ? (f.holes ?? []).map((h) => { const q = h.map((p) => { const d = sub(p, f.o); return [dot(d, f.u), dot(d, f.w)]; }); if (area2(q) > 0) q.reverse(); return q; }) : [];
      const hb = this.fine ? min(b, 0.006) : 0;
      const hs1 = hs.map((h) => (hb ? offset2(h, hb) : h));
      this.shaded(mat, f, hs1);
      if (t && !f.noInner) {
        const back = mul(f.n, -1), im = f.inner ?? inner ?? mat;
        let ring = f.v.map((i) => { const d = sub(inP[i], f.o); return [dot(d, f.u), dot(d, f.w)]; });
        // A narrow frame round a window: the inner side never crosses the opening.
        if (hs.length) ring = offset2(f.ring, f.v.map((_, k) => {
          const g = nb(f, k); if (!g) return 0;
          const a = f.ring[k], c = f.ring[(k + 1) % f.m], l = hypot(c[0] - a[0], c[1] - a[1]), m = [-(c[1] - a[1]) / l, (c[0] - a[0]) / l];
          let room = 1e9; for (const h of hs) for (const p of h) room = min(room, (p[0] - a[0]) * m[0] + (p[1] - a[1]) * m[1]);
          return max(0, min(t * Math.tan(Math.acos(max(-0.99, min(1, dot(f.n, g.n)))) / 2), room - 0.004));
        }));
        this.flat(im, ring, hs, (p) => f.to3(p, -t), back);
      }
      hs.forEach((h, i) => this.rim(f.rim ?? mat, mat, h, hs1[i], f.to3, f.n, f.u, f.w, hb, t || 0.02));
      // Edges: the cut to the neighbour (drawn once), or the rim of an open edge.
      for (let k = 0; k < f.m; k++) {
        const j = (k + 1) % f.m, g = nb(f, k);
        if (g) {
          if (g.skip || !(f.cut[k] > 0) || F.indexOf(f) > F.indexOf(g)) continue;
          const ga = g.v.indexOf(f.v[k]), gc = g.v.indexOf(f.v[j]);
          this.quad(mat, f.Q[k], f.Q[j], g.Q[gc], g.Q[ga], f.N[k], f.N[j], g.N[gc], g.N[ga]);
        } else if (t) {
          const a = f.v[k], c = f.v[j];
          const m = norm(cross(sub(P[c], P[a]), f.n));
          const A = f.E[k], C = f.E[j];
          if (bb) this.quad(mat, f.Q[k], f.Q[j], C, A, f.n, f.n, m, m);
          this.quad(f.rim ?? mat, A, C, inP[c], inP[a], m);
          // The end of the cut edge, between the rims of its two faces.
          const i = (k + f.m - 1) % f.m, h = nb(f, i);
          if (h && !h.skip && f.cut[i] > 0 && at.get(a).length === 2) {
            const l = h.v.indexOf(a);
            this.quad(mat, f.Q[k], A, h.E[l], h.Q[l], m);
            this.face(f.rim ?? mat, A, h.E[l], inP[a], m, m, m);
          }
        }
      }
    }
    // Corners: a small polygon between the inset corners of the faces round a vertex.
    if (b > 0) for (const [a, fs] of at) {
      if (fs.length < 3 || fs.every((f) => f.skip)) continue;
      const ring = [];
      let f = fs[0];
      for (let i = 0; i <= fs.length && f; i++) {
        const k = f.v.indexOf(a);
        ring.push([f.Q[k], f.N[k]]);
        f = nb(f, k);
        if (f === fs[0]) break;
      }
      const uniq = ring.filter(([p], i) => dist(p, ring[(i + 1) % ring.length][0]) > 1e-6);
      for (let i = 1; i + 1 < uniq.length; i++) this.face(fs[0].mat, uniq[0][0], uniq[i][0], uniq[i + 1][0], uniq[0][1], uniq[i][1], uniq[i + 1][1]);
    }
    return F;
  }
  /** A hull's face: its own normals at the corners (curves), flat inside. */
  shaded(mat, f, hs) {
    const tris = triangles(f.q, hs);
    const all = [...f.q, ...hs.flat()].map((p) => f.to3(p)), nn = [...f.N, ...hs.flat().map(() => f.n)];
    for (const [a, b, c] of tris) this.face(mat, all[a], all[b], all[c], nn[a], nn[b], nn[c]);
  }
  /** A side profile [[z, y], …] pulled from x0 to x1 (cut edges b). */
  prism(mat, prof, x0, x1, {b = 0.012, side = null, smooth = 30, mats = null, holes = []} = {}) {
    const n = prof.length;
    const cz = prof.reduce((s, p) => s + p[0], 0) / n, cy = prof.reduce((s, p) => s + p[1], 0) / n;
    const ccw = area2(prof) > 0;
    const faces = [
      {p: prof.map(([z, y]) => [x0, y, z]), mat: side ?? mat, out: [x0 - x1, 0, 0], holes: holes.map((h) => h.map(([z, y]) => [x0, y, z]))},
      {p: prof.map(([z, y]) => [x1, y, z]), mat: side ?? mat, out: [x1 - x0, 0, 0], holes: holes.map((h) => h.map(([z, y]) => [x1, y, z]))},
    ];
    prof.forEach(([z, y], i) => {
      const [z2, y2] = prof[(i + 1) % n];
      const o = ccw ? [y2 - y, z - z2] : [y - y2, z2 - z]; // outward in (z, y)
      faces.push({p: [[x0, y, z], [x1, y, z], [x1, y2, z2], [x0, y2, z2]], mat: mats?.[i] ?? mat, out: [0, o[1], o[0]]});
    });
    this.hull(faces, {inside: [(x0 + x1) / 2, cy, cz], b, smooth});
    if (holes.length && this.fine) { // walls of the holes through the body
      for (const h of holes) {
        const cc = area2(h) > 0;
        h.forEach(([z, y], i) => { const [z2, y2] = h[(i + 1) % h.length]; const o = cc ? [y - y2, z2 - z] : [y2 - y, z - z2]; this.quad(mat, [x0, y, z], [x1, y, z], [x1, y2, z2], [x0, y2, z2], norm([0, o[1], o[0]])); });
      }
    }
  }

  /**
   * A body of revolution: profile [[radius, height, surface?], …] about an axis
   * from p along d. Steps flatter than `crease` degrees are drawn as a curve,
   * long steps win at the corners. arc: [from, to] turns.
   */
  lathe(mat, prof, {p = [0, 0, 0], d = [0, 1, 0], seg = 24, crease = 40, arc = null, x = null} = {}) {
    if (!this.fine) seg = max(6, Math.round(seg * (this.detail === 1 ? 0.45 : 0.3)));
    const Y = norm(d), X0 = x ?? (abs(Y[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]);
    const X = norm(cross(Y, cross(X0, Y))), Z = cross(X, Y);
    const m = prof.length - 1;
    const sn = [];
    for (let i = 0; i < m; i++) { const [r0, h0] = prof[i], [r1, h1] = prof[i + 1]; const l = hypot(r1 - r0, h1 - h0) || 1e-9; sn.push([(h1 - h0) / l, -(r1 - r0) / l, l]); }
    const cc = cos(crease * D2R);
    const N = (i, s) => { // the normal of step s at point i
      const o = s === i ? i - 1 : i;
      if (o < 0 || o >= m) return sn[s];
      const a = sn[s], c = sn[o];
      if (a[0] * c[0] + a[1] * c[1] < cc) return a;
      const wa = a[2] * a[2], wc = c[2] * c[2];
      const v = [a[0] * wa + c[0] * wc, a[1] * wa + c[1] * wc], l = hypot(...v) || 1;
      return [v[0] / l, v[1] / l];
    };
    const [a0, a1] = arc ? [arc[0] * 2 * PI, arc[1] * 2 * PI] : [0, 2 * PI];
    const dirs = [];
    for (let k = 0; k <= seg; k++) { const w = a0 + (a1 - a0) * k / seg; dirs.push(add(mul(X, cos(w)), mul(Z, sin(w)))); }
    const at = (i, k) => add(add(p, mul(Y, prof[i][1])), mul(dirs[k], prof[i][0]));
    const nm = (n, k) => norm(add(mul(dirs[k], n[0]), mul(Y, n[1])));
    for (let i = 0; i < m; i++) {
      const mt = prof[i][2] ?? mat;
      const n0 = N(i, i), n1 = N(i + 1, i);
      if (prof[i][0] < 1e-6 && prof[i + 1][0] < 1e-6) continue;
      for (let k = 0; k < seg; k++) this.quad(mt, at(i, k), at(i, k + 1), at(i + 1, k + 1), at(i + 1, k), nm(n0, k), nm(n0, k + 1), nm(n1, k + 1), nm(n1, k));
    }
  }
  /** A cylinder from p to q with cut rims. */
  cyl(mat, p, q, r, {r1 = r, seg = 14, b = r < 0.036 ? 0 : 0.006, caps = true, cap = null} = {}) {
    const L = dist(p, q);
    b = this.fine ? min(b, r * 0.5, r1 * 0.5, L * 0.4) : 0;
    const prof = [];
    if (caps) prof.push([0, 0, cap ?? mat], [r - b, 0]); else prof.push([r - b, 0]);
    if (b) prof.push([r, b]);
    if (b) prof.push([r1, L - b]);
    prof.push([r1 - b, L, cap ?? mat]);
    if (caps) prof.push([0, L]);
    this.lathe(mat, prof, {p, d: sub(q, p), seg, crease: 50});
  }
  /** A bolt's head or a stud on a face: six sides and a top. */
  nut(mat, p, d, r, h, seg = 6) {
    if (!this.fine) return;
    this.lathe(mat, [[r, 0], [r, h], [0, h]], {p, d, seg, crease: 20});
  }
  /** A bar lying on something: its top, two cut long edges, sides and ends (`under`: its underside too); x its length, y up. */
  slat(mat, [w, h, l], b, under = false) {
    const x = w / 2, z = l / 2, y = h / 2, up = [0, 1, 0], f = [0, 0, 1], k = [0, 0, -1];
    this.quad(mat, [-x, y, -z + b], [x, y, -z + b], [x, y, z - b], [-x, y, z - b], up);
    if (under) this.quad(mat, [-x, -y, -z], [x, -y, -z], [x, -y, z], [-x, -y, z], [0, -1, 0]);
    for (const [g, n] of [[1, f], [-1, k]]) {
      this.quad(mat, [-x, y, g * (z - b)], [x, y, g * (z - b)], [x, y - b, g * z], [-x, y - b, g * z], up, up, n, n);
      this.quad(mat, [-x, y - b, g * z], [x, y - b, g * z], [x, -y, g * z], [-x, -y, g * z], n);
    }
    for (const g of [-1, 1]) {
      const n = [g, 0, 0], P = [[g * x, -y, -z], [g * x, y - b, -z], [g * x, y, -z + b], [g * x, y, z - b], [g * x, y - b, z], [g * x, -y, z]];
      for (let i = 1; i < 5; i++) this.face(mat, P[0], P[i], P[i + 1], n, n, n);
    }
  }
  /** A pipe through points, corners bent with radius `bend`. */
  tube(mat, pts, r, {seg = 8, bend = 0, k = 4, caps = true, closed = false} = {}) {
    if (!this.fine) { seg = this.detail === 1 ? 4 : 3; k = 1; bend = 0; }
    let path = pts;
    if (bend) {
      path = [];
      pts.forEach((p, i) => {
        const a = pts[i - 1] ?? (closed ? pts.at(-1) : null), c = pts[i + 1] ?? (closed ? pts[0] : null);
        if (!a || !c) { path.push(p); return; }
        const da = norm(sub(a, p)), dc = norm(sub(c, p));
        const h = Math.acos(max(-1, min(1, dot(da, dc)))) / 2;
        if (h > 1.55) { path.push(p); return; }
        const t = min(bend / Math.tan(h), dist(a, p) * 0.48, dist(c, p) * 0.48);
        const p0 = mad(p, da, t), p1 = mad(p, dc, t);
        for (let i2 = 0; i2 <= k; i2++) { const w = i2 / k; path.push(add(add(mul(p0, (1 - w) * (1 - w)), mul(p, 2 * w * (1 - w))), mul(p1, w * w))); }
      });
    }
    const n = path.length;
    const tan = path.map((p, i) => { const a = path[i - 1] ?? (closed ? path.at(-1) : p), c = path[i + 1] ?? (closed ? path[0] : p); return norm(sub(c, a)); });
    let up = abs(tan[0][1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
    const rings = path.map((p, i) => {
      const t = tan[i];
      const s = norm(cross(t, up)); up = norm(cross(s, t));
      // Keep the pipe's width at a corner.
      const a = path[i - 1] ?? null, c = path[i + 1] ?? null;
      const w = a && c ? 1 / max(0.6, sqrt((1 + dot(norm(sub(p, a)), norm(sub(c, p)))) / 2)) : 1;
      const R = typeof r === 'function' ? r(i / (n - 1)) : r;
      return Array.from({length: seg}, (_, j) => { const f = j / seg * 2 * PI; const dn = add(mul(s, cos(f)), mul(up, sin(f))); return [mad(p, dn, R * (i === 0 || i === n - 1 ? 1 : (1 + w) / 2)), dn]; });
    });
    for (let i = 0; i + 1 < n + (closed ? 1 : 0); i++) for (let j = 0; j < seg; j++) {
      const A = rings[i], B = rings[(i + 1) % n], j2 = (j + 1) % seg;
      this.quad(mat, A[j][0], A[j2][0], B[j2][0], B[j][0], A[j][1], A[j2][1], B[j2][1], B[j][1]);
    }
    if (caps && !closed) for (const [ring, d] of [[rings[0], mul(tan[0], -1)], [rings[n - 1], tan[n - 1]]]) for (let j = 1; j + 1 < seg; j++) this.face(mat, ring[0][0], ring[j][0], ring[j + 1][0], d, d, d);
  }

  /**
   * A pane of glass in an opening `pts` (flat): a thin sheet `depth` behind its
   * plane and a black border `frit` wide on both sides of it.
   */
  pane(pts, {out, depth = 0.012, frit = 0.03, mat = 'glass', frits = 'frit'} = {}) {
    let n = newell(pts);
    if (dot(n, out) < 0) n = mul(n, -1);
    if (!this.fine) { this.flat3('glassDark', pts, [], mad([0, 0, 0], n, 0.006), n); return; }
    const move = mul(n, -depth);
    this.into('glass', () => { this.flat3(mat, pts, [], move, n); });
    if (frit) {
      const u = norm(sub(pts[1], pts[0])), v = cross(n, u);
      let ring = pts.map((p) => { const d = sub(p, pts[0]); return [dot(d, u), dot(d, v)]; });
      if (area2(ring) < 0) ring = ring.reverse();
      const q = offset2(ring, frit);
      const to = (p, z) => add(add(add(pts[0], mul(u, p[0])), mul(v, p[1])), mul(n, z - depth));
      for (let i = 0; i < ring.length; i++) {
        const j = (i + 1) % ring.length;
        this.quad(frits, to(ring[i], 0.0015), to(ring[j], 0.0015), to(q[j], 0.0015), to(q[i], 0.0015), n);
        this.quad(frits, to(ring[i], -0.0015), to(ring[j], -0.0015), to(q[j], -0.0015), to(q[i], -0.0015), mul(n, -1));
      }
    }
  }
  flat3(mat, pts, holes, move, n) {
    const u = norm(sub(pts[1], pts[0])), v = cross(n, u);
    const to2 = (p) => { const d = sub(p, pts[0]); return [dot(d, u), dot(d, v)]; };
    let ring = pts.map(to2); if (area2(ring) < 0) ring.reverse();
    const o = add(pts[0], move);
    this.flat(mat, ring, holes, (p) => add(add(o, mul(u, p[0])), mul(v, p[1])), n);
  }

  // ---- pictures and screens

  /** A sign from the atlas: centre, the way it faces, its up, its height in metres; colour of a surface. */
  sign(rect, c, n, up, h, mat = 'ink', stretch = 1) {
    if (!this.fine) return;
    n = norm(n);
    // Seen from a mirrored side the letters must not be mirrored.
    const s = norm(cross(up, n)), t = cross(n, s);
    const w = h * rect.w / rect.h * stretch;
    const [u0, v0, u1, v1] = rect.uv;
    const at = (a, b) => add(add(mad(c, n, 0.0022), mul(s, a * w / 2)), mul(t, b * h / 2));
    const f = this.flip;
    const U = (a, b) => [(f ? 1 - (a + 1) / 2 : (a + 1) / 2) * (u1 - u0) + u0, (b + 1) / 2 * (v1 - v0) + v0];
    this.into('decal', () => {
      this.tri(mat, at(-1, -1), at(1, -1), at(1, 1), n, n, n, U(-1, -1), U(1, -1), U(1, 1));
      this.tri(mat, at(-1, -1), at(1, 1), at(-1, 1), n, n, n, U(-1, -1), U(1, 1), U(-1, 1));
    });
  }
  /** A place for a screen: its centre, the way it faces, up, size; read by the page. */
  screen(id, c, n, up, w, h) {
    n = norm(n);
    const s = norm(cross(up, n)), t = cross(n, s);
    if (this.fine) this.screens.push({id, node: this.nodes[this.cur].name, c: this.world(c), x: this.dir(s), y: this.dir(t), w, h});
  }

  /**
   * Split the triangles of these surfaces until no edge is longer than `max`:
   * the light is measured at the corners. An edge is cut in its middle by both
   * its triangles, so no gaps open.
   */
  split(names, max) {
    const ids = new Set(names.map((n) => this.mats[n]));
    for (const L of Object.values(this.layers)) {
      const o = {pos: [], nor: [], mat: [], node: [], uv: []};
      const P = (i) => [L.pos[i * 3], L.pos[i * 3 + 1], L.pos[i * 3 + 2]], Q = (i) => [L.nor[i * 3], L.nor[i * 3 + 1], L.nor[i * 3 + 2]], U = (i) => [L.uv[i * 2], L.uv[i * 2 + 1]];
      const put = (t, V) => { for (const v of V) { o.pos.push(...v.p); o.nor.push(...v.n); o.uv.push(...v.u); } o.mat.push(L.mat[t]); o.node.push(L.node[t]); };
      const half = (a, b) => ({p: lerp(a.p, b.p, 0.5), n: norm(add(a.n, b.n)), u: [(a.u[0] + b.u[0]) / 2, (a.u[1] + b.u[1]) / 2]});
      const cut = (t, a, b, c) => {
        const ab = dist(a.p, b.p), bc = dist(b.p, c.p), ca = dist(c.p, a.p), m = Math.max(ab, bc, ca);
        if (m <= max) { put(t, [a, b, c]); return; }
        if (m === ab) { const h = half(a, b); cut(t, a, h, c); cut(t, h, b, c); } else if (m === bc) { const h = half(b, c); cut(t, a, b, h); cut(t, a, h, c); } else { const h = half(c, a); cut(t, a, b, h); cut(t, h, b, c); }
      };
      L.mat.forEach((id, t) => { const V = [0, 1, 2].map((k) => ({p: P(t * 3 + k), n: Q(t * 3 + k), u: U(t * 3 + k)})); if (ids.has(id)) cut(t, ...V); else put(t, V); });
      Object.assign(L, o);
    }
  }

  /** Join equal corners; returns typed arrays per layer. */
  pack() {
    const out = {};
    for (const [name, L] of Object.entries(this.layers)) {
      const map = new Map(), pos = [], nor = [], mat = [], node = [], uv = [], idx = [];
      const n = L.pos.length / 3;
      for (let i = 0; i < n; i++) {
        const t = (i / 3) | 0;
        const p = L.pos.slice(i * 3, i * 3 + 3), q = L.nor.slice(i * 3, i * 3 + 3), w = L.uv.slice(i * 2, i * 2 + 2);
        const key = `${p.map((x) => Math.round(x * 1e4)).join()}|${q.map((x) => Math.round(x * 60)).join()}|${L.mat[t]}|${L.node[t]}|${w.map((x) => Math.round(x * 4096)).join()}`;
        let k = map.get(key);
        if (k === undefined) { k = pos.length / 3; map.set(key, k); pos.push(...p); nor.push(...q); mat.push(L.mat[t]); node.push(L.node[t]); uv.push(...w); }
        idx.push(k);
      }
      out[name] = {pos, nor, mat, node, uv, idx};
    }
    return out;
  }
}

/** The shift of a corner that moves every plane there inward by t. */
function inward(ns, t) {
  const A = [[1e-6, 0, 0], [0, 1e-6, 0], [0, 0, 1e-6]], r = [0, 0, 0];
  const seen = [];
  for (const n of ns) {
    if (seen.some((m) => dot(m, n) > 0.9995)) continue;
    seen.push(n);
    for (let i = 0; i < 3; i++) { r[i] -= n[i] * t; for (let j = 0; j < 3; j++) A[i][j] += n[i] * n[j]; }
  }
  const det = (m) => m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) - m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) + m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]);
  const D = det(A);
  const d = [0, 1, 2].map((k) => det(A.map((row, i) => row.map((v, j) => (j === k ? r[i] : v)))) / D);
  const l = len(d);
  return l > t * 3 ? mul(d, t * 3 / l) : d;
}
