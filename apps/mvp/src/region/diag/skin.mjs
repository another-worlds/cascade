// The outside of a shut machine (ADR 0097): from afar nobody sees what is
// under its cover, and there are six machines and four wheels on a vehicle.
// The body is looked at from a dozen sides, in squares of `CELL`; a triangle
// that is the nearest in no square of any of them is left out. One side is one
// small job, so it can be made little by little.
import {THREE} from '../nodes/common.mjs';

/** The side of a square, m: at the nearest a body is shown as one piece (module.mjs, NEAR) it is less than a point of the picture. */
const CELL = 0.004;
/** From where one looks: ahead, askew all round, and once from behind (a wheel is open there). */
const SIDES = [[0, 0, 1], ...[25, 70].flatMap((t) => Array.from({length: t > 50 ? 6 : 4}, (_, i) => { const a = (i + 0.5) / (t > 50 ? 6 : 4) * Math.PI * 2, s = Math.sin(t * Math.PI / 180); return [s * Math.cos(a), s * Math.sin(a), Math.cos(t * Math.PI / 180)]; })), [0, 0, -1]];

/** `geo`: indexed, one body; `flat`: it lies and is looked at from above. Returns {jobs, done()}: done() makes what is not made yet and gives the geometry. */
export function skin(geo, flat = false) {
  const P = geo.attributes.position, I = geo.index.array, n = I.length / 3, keep = new Uint8Array(n), X = new Float32Array(P.count), Y = new Float32Array(P.count), Z = new Float32Array(P.count);
  const left = SIDES.map(([x, y, z]) => (flat ? [x, z, -y] : [x, y, z]));
  function look([dx, dy, dz]) {
    // The picture's right and up, square to the way of the look.
    const f = Math.abs(dy) > 0.9 ? [0, 0, -1] : [0, 1, 0], r = [f[1] * dz - f[2] * dy, f[2] * dx - f[0] * dz, f[0] * dy - f[1] * dx], l = Math.hypot(...r); for (let i = 0; i < 3; i++) r[i] /= l;
    const u = [dy * r[2] - dz * r[1], dz * r[0] - dx * r[2], dx * r[1] - dy * r[0]];
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (let i = 0; i < P.count; i++) {
      const a = P.getX(i), b = P.getY(i), c = P.getZ(i), x = X[i] = (a * r[0] + b * r[1] + c * r[2]) / CELL, y = Y[i] = (a * u[0] + b * u[1] + c * u[2]) / CELL; Z[i] = a * dx + b * dy + c * dz;
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
    }
    x0 = Math.floor(x0); y0 = Math.floor(y0);
    const w = Math.ceil(x1) - x0 + 1, h = Math.ceil(y1) - y0 + 1, near = new Float32Array(w * h).fill(-1e9), who = new Int32Array(w * h).fill(-1);
    for (let t = 0; t < n; t++) {
      const a = I[t * 3], b = I[t * 3 + 1], c = I[t * 3 + 2], ax = X[a] - x0, ay = Y[a] - y0, bx = X[b] - x0, by = Y[b] - y0, cx = X[c] - x0, cy = Y[c] - y0, area = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
      if (area <= 1e-6) continue; // its back
      const i1 = Math.min(w - 1, Math.floor(Math.max(ax, bx, cx) - 0.5)), j1 = Math.min(h - 1, Math.floor(Math.max(ay, by, cy) - 0.5));
      for (let j = Math.max(0, Math.ceil(Math.min(ay, by, cy) - 0.5)); j <= j1; j++) for (let i = Math.max(0, Math.ceil(Math.min(ax, bx, cx) - 0.5)); i <= i1; i++) {
        const px = i + 0.5, py = j + 0.5, p = ((bx - px) * (cy - py) - (by - py) * (cx - px)) / area, q = ((cx - px) * (ay - py) - (cy - py) * (ax - px)) / area, s = 1 - p - q;
        if (p < 0 || q < 0 || s < 0) continue;
        const z = p * Z[a] + q * Z[b] + s * Z[c], k = j * w + i;
        if (z > near[k]) { near[k] = z; who[k] = t; }
      }
    }
    for (const t of who) if (t >= 0) keep[t] = 1;
  }
  let out = null;
  return {
    jobs: left.map(() => () => { if (left.length) look(left.shift()); }),
    done() {
      if (out) return out;
      while (left.length) look(left.shift());
      const at = new Int32Array(P.count).fill(-1), idx = [], from = [];
      for (let t = 0; t < n; t++) if (keep[t]) for (let k = 0; k < 3; k++) { const v = I[t * 3 + k]; if (at[v] < 0) { at[v] = from.length; from.push(v); } idx.push(at[v]); }
      out = new THREE.BufferGeometry(); out.setIndex(idx);
      for (const [name, a] of Object.entries(geo.attributes)) { const m = a.itemSize, b = new a.array.constructor(from.length * m); from.forEach((v, i) => { for (let k = 0; k < m; k++) b[i * m + k] = a.array[v * m + k]; }); out.setAttribute(name, new THREE.BufferAttribute(b, m, a.normalized)); }
      out.computeBoundingBox(); out.computeBoundingSphere();
      return out;
    },
  };
}
skin.SIDES = SIDES;
