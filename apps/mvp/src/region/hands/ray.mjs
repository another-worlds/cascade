// What the eyes' ray meets close by: the boxes and floors that the body walks
// on and against, and the ground. For putting things down and for not seeing
// a thing through a wall.
import {add, mad, sub, len} from '../../game/math.mjs';

/** Enter and leave of a ray through a box; null when it misses. Returns [t, axis, sign]. */
function boxHit(o, d, mn, mx) {
  let t0 = -Infinity, t1 = Infinity, ax = 1, sg = 1;
  for (let i = 0; i < 3; i++) {
    if (Math.abs(d[i]) < 1e-9) { if (o[i] < mn[i] || o[i] > mx[i]) return null; continue; }
    let a = (mn[i] - o[i]) / d[i], b = (mx[i] - o[i]) / d[i], s = -1;
    if (a > b) { const c = a; a = b; b = c; s = 1; }
    if (a > t0) { t0 = a; ax = i; sg = s; }
    if (b < t1) t1 = b;
    if (t0 > t1) return null;
  }
  return t1 < 0 ? null : [t0, ax, sg];
}

/**
 * How far along a ray the drawn triangles of a thing are met, in the thing's
 * own frame (`o`, `d`: THREE.Vector3); -1: the ray goes past it.
 */
export function shapeHit(geo, o, d) {
  const p = geo.attributes.position?.array;
  if (!p) return -1; // its numbers are gone (region/slim.mjs)
  const ix = geo.index?.array ?? null, n = ix ? ix.length : p.length / 3;
  let best = 1e9;
  for (let i = 0; i < n; i += 3) {
    const a = 3 * (ix ? ix[i] : i), b = 3 * (ix ? ix[i + 1] : i + 1), c = 3 * (ix ? ix[i + 2] : i + 2);
    const ax = p[a], ay = p[a + 1], az = p[a + 2];
    const ex = p[b] - ax, ey = p[b + 1] - ay, ez = p[b + 2] - az, fx = p[c] - ax, fy = p[c + 1] - ay, fz = p[c + 2] - az;
    const px = d.y * fz - d.z * fy, py = d.z * fx - d.x * fz, pz = d.x * fy - d.y * fx, det = ex * px + ey * py + ez * pz;
    if (det > -1e-14 && det < 1e-14) continue;
    const tx = o.x - ax, ty = o.y - ay, tz = o.z - az, u = (tx * px + ty * py + tz * pz) / det;
    if (u < 0 || u > 1) continue;
    const qx = ty * ez - tz * ey, qy = tz * ex - tx * ez, qz = tx * ey - ty * ex, v = (d.x * qx + d.y * qy + d.z * qz) / det;
    if (v < 0 || u + v > 1) continue;
    const t = (fx * qx + fy * qy + fz * qz) / det;
    if (t > 0 && t < best) best = t;
  }
  return best < 1e9 ? best : -1;
}

/**
 * The nearest surface along the look, in the frame the body stands in:
 * {p: system point, l: local point, n: local normal, d, top} or null.
 */
export function lookSurface(R, max = 2.6) {
  const {g} = R, f = g.frame, {eye, dir} = R.eyeDir();
  const o = f.toLocal(eye), d = f.dirToLocal(dir);
  const e = mad(o, d, max), pad = 0.05;
  const cols = f.colliders(Math.min(o[0], e[0]) - pad, Math.min(o[2], e[2]) - pad, Math.max(o[0], e[0]) + pad, Math.max(o[2], e[2]) + pad) ?? [];
  let best = null;
  const take = (t, n) => { if (t > 0.05 && t <= max && (!best || t < best.d)) best = {d: t, n}; };
  for (const c of cols) {
    if (c.type === 'floor') {
      if (Math.abs(d[1]) < 1e-6) continue;
      const t = (c.y - o[1]) / d[1], x = o[0] + d[0] * t, z = o[2] + d[2] * t;
      if (x >= c.min[0] && x <= c.max[0] && z >= c.min[1] && z <= c.max[1]) take(t, [0, d[1] < 0 ? 1 : -1, 0]);
    } else if (c.type === 'box') {
      const h = boxHit(o, d, c.min, c.max);
      if (h && h[0] > 0) { const n = [0, 0, 0]; n[h[1]] = h[2]; take(h[0], n); }
    } else if (c.type === 'obb') {
      // Turned about the vertical: the ray in the box's own axes.
      const dx = o[0] - c.x, dz = o[2] - c.z;
      const lo = [dx * c.cos - dz * c.sin, o[1], dx * c.sin + dz * c.cos], ld = [d[0] * c.cos - d[2] * c.sin, d[1], d[0] * c.sin + d[2] * c.cos];
      const h = boxHit(lo, ld, [-c.hx, c.y0, -c.hz], [c.hx, c.y1, c.hz]);
      if (h && h[0] > 0) { const m = [0, 0, 0]; m[h[1]] = h[2]; take(h[0], [m[0] * c.cos + m[2] * c.sin, m[1], -m[0] * c.sin + m[2] * c.cos]); }
    }
  }
  if (f.ground && d[1] < 0) {
    // The ground: a short march and a few halvings.
    let a = 0.05, b = null;
    for (let t = 0.15; t <= max; t += 0.15) { const p = mad(o, d, t); if (p[1] < f.ground(p[0], p[2])) { b = t; break; } a = t; }
    if (b != null) {
      for (let i = 0; i < 7; i++) { const m = (a + b) / 2, p = mad(o, d, m); if (p[1] < f.ground(p[0], p[2])) b = m; else a = m; }
      take(b, [0, 1, 0]);
    }
  }
  if (!best) return null;
  const l = mad(o, d, best.d);
  return {...best, l, p: f.toSys(l), top: best.n[1] > 0.7, frame: f};
}

/** The surface below a local point `l` of frame `f` (from `up` above it): its height, or null. */
export function surfaceBelow(f, l, up = 0.12, deep = 3) {
  const cols = f.colliders(l[0] - 0.02, l[2] - 0.02, l[0] + 0.02, l[2] + 0.02) ?? [];
  let top = null;
  const see = (y) => { if (y <= l[1] + up && y > l[1] - deep && (top == null || y > top)) top = y; };
  for (const c of cols) {
    if (c.type === 'floor') { if (l[0] >= c.min[0] && l[0] <= c.max[0] && l[2] >= c.min[1] && l[2] <= c.max[1]) see(c.y); }
    else if (c.type === 'box') { if (l[0] >= c.min[0] && l[0] <= c.max[0] && l[2] >= c.min[2] && l[2] <= c.max[2]) see(c.max[1]); }
    else if (c.type === 'obb') { const dx = l[0] - c.x, dz = l[2] - c.z; if (Math.abs(dx * c.cos - dz * c.sin) < c.hx && Math.abs(dx * c.sin + dz * c.cos) < c.hz) see(c.y1); }
  }
  if (f.ground) see(f.ground(l[0], l[2]));
  return top;
}

/** Is there a wall between the eyes and a system point? `slack` — how far before the point a hit still does not count. */
export function hidden(R, sys, slack = 0.16) {
  const f = R.g.frame, eye = R.game.eyeWorld(), o = f.toLocal(eye), q = f.toLocal(sys), v = sub(q, o), L = len(v);
  if (L < 0.3) return false;
  const d = [v[0] / L, v[1] / L, v[2] / L];
  for (const c of f.colliders(Math.min(o[0], q[0]), Math.min(o[2], q[2]), Math.max(o[0], q[0]), Math.max(o[2], q[2])) ?? []) {
    if (c.type !== 'box') continue;
    // What the thing stands on or in does not hide it.
    if (q[0] > c.min[0] - 0.05 && q[0] < c.max[0] + 0.05 && q[1] > c.min[1] - 0.05 && q[1] < c.max[1] + 0.08 && q[2] > c.min[2] - 0.05 && q[2] < c.max[2] + 0.05) continue;
    const h = boxHit(o, d, c.min, c.max);
    if (h && h[0] > 0 && h[0] < L - slack) return true;
  }
  return false;
}
export {add};
