// The light that reaches each corner of a model: rays from it over its half
// of the sky against the model itself, 255 open … 0 closed. A wheel and other
// parts that turn see only themselves; everything else sees the whole model
// at rest. `guest(node)`: parts that are not always there (the driver) take
// their light from everything and keep it from nobody. A tree of boxes keeps it to seconds.

const LEAF = 6;

/** Triangles of the layers that block light (not glass, not signs). */
function solid(layers, keep) {
  const P = [];
  for (const [name, L] of Object.entries(layers)) {
    if (name === 'glass' || name === 'decal') continue;
    for (let i = 0; i < L.idx.length; i += 3) {
      if (!keep(L.node[L.idx[i]])) continue;
      for (let k = 0; k < 3; k++) { const v = L.idx[i + k] * 3; P.push(L.pos[v], L.pos[v + 1], L.pos[v + 2]); }
    }
  }
  return new Float64Array(P);
}
function tree(P) {
  const n = P.length / 9;
  const ids = Uint32Array.from({length: n}, (_, i) => i);
  const C = new Float64Array(n * 3);
  for (let i = 0; i < n; i++) for (let a = 0; a < 3; a++) C[i * 3 + a] = (P[i * 9 + a] + P[i * 9 + 3 + a] + P[i * 9 + 6 + a]) / 3;
  const box = [], kid = []; // per node: 6 numbers; [left, right] or [−first−1, count]
  const make = (a, b) => {
    const me = box.length / 6;
    const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
    for (let i = a; i < b; i++) for (let k = 0; k < 9; k++) { const v = P[ids[i] * 9 + k], x = k % 3; if (v < lo[x]) lo[x] = v; if (v > hi[x]) hi[x] = v; }
    box.push(...lo, ...hi); kid.push(0, 0);
    if (b - a <= LEAF) { kid[me * 2] = -a - 1; kid[me * 2 + 1] = b - a; return me; }
    const e = [hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]], ax = e[0] > e[1] ? (e[0] > e[2] ? 0 : 2) : (e[1] > e[2] ? 1 : 2);
    const part = Array.from(ids.subarray(a, b)).sort((p, q) => C[p * 3 + ax] - C[q * 3 + ax]);
    ids.set(part, a);
    const m = (a + b) >> 1;
    const l = make(a, m), r = make(m, b);
    kid[me * 2] = l; kid[me * 2 + 1] = r;
    return me;
  };
  if (n) make(0, n);
  return {P, ids, box: new Float64Array(box), kid: new Int32Array(kid), n};
}
/**
 * The light that the cabin's lamps (surface `lamp`) throw on each corner near
 * them, 0…255 as the root of its share: {layer: Uint8Array}. The page turns
 * it up and down with the lamps, so a room is lit without a light source.
 */
export function lamps(layers, lamp, {full = 0.16, known = null, guest = () => false} = {}) {
  const out = {}, S = [];
  for (const [name, L] of Object.entries(layers)) {
    out[name] = new Uint8Array(L.pos.length / 3);
    for (let i = 0; i < L.idx.length; i += 3) {
      if (L.mat[L.idx[i]] !== lamp) continue;
      const [a, b, c] = [0, 1, 2].map((k) => { const v = L.idx[i + k] * 3; return [L.pos[v], L.pos[v + 1], L.pos[v + 2]]; });
      const e = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], f = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
      const n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]], l = Math.hypot(...n);
      if (l < 1.5e-3) continue; // the thin ends of a strip
      const k = Math.min(5, Math.ceil(Math.max(Math.hypot(...e), Math.hypot(...f)) / 0.22));
      for (let j = 0; j < k; j++) {
        // Points spread evenly over the triangle.
        let p = (0.5 + j * 0.7548776662) % 1, q = (0.5 + j * 0.5698402910) % 1;
        if (p + q > 1) { p = 1 - p; q = 1 - q; }
        S.push([a[0] + e[0] * p + f[0] * q + n[0] / l * 0.004, a[1] + e[1] * p + f[1] * q + n[1] / l * 0.004, a[2] + e[2] * p + f[2] * q + n[2] / l * 0.004, n[0] / l, n[1] / l, n[2] / l, l / 2 / k]);
      }
    }
  }
  if (!S.length) return out;
  const alone = tree(solid(layers, (n) => !guest(n))), manned = tree(solid(layers, () => true));
  for (const [name, L] of Object.entries(layers)) {
    if (name === 'glass') continue;
    const res = out[name], n = L.pos.length / 3;
    for (let i = 0; i < n; i++) {
      const was = known?.(name, L, i);
      if (was) { res[i] = was[1]; continue; }
      const T = guest(L.node[i]) ? manned : alone, nx = L.nor[i * 3], ny = L.nor[i * 3 + 1], nz = L.nor[i * 3 + 2];
      const ox = L.pos[i * 3] + nx * 0.006, oy = L.pos[i * 3 + 1] + ny * 0.006, oz = L.pos[i * 3 + 2] + nz * 0.006;
      let sum = 0;
      for (const [x, y, z, a, b, c, area] of S) {
        const dx = x - ox, dy = y - oy, dz = z - oz, d = Math.hypot(dx, dy, dz);
        if (d > 3) continue;
        const to = (dx * nx + dy * ny + dz * nz) / d, from = -(dx * a + dy * b + dz * c) / d;
        if (to <= 0 || from <= 0) continue;
        const e = area * to * from / (d * d + 0.01);
        if (e < full * 2e-3) continue;
        if (hit(T, ox, oy, oz, dx / d, dy / d, dz / d, d - 0.004, true) >= d - 0.004) sum += e;
      }
      res[i] = Math.round(255 * Math.sqrt(Math.min(1, sum / full)));
    }
  }
  return out;
}

const stack = new Int32Array(128);
/** The nearest hit along a ray within `far` (`any`: the first one found), or `far`. */
function hit(T, ox, oy, oz, dx, dy, dz, far, any = false) {
  if (!T.n) return far;
  const {P, ids, box, kid} = T;
  const ix = 1 / (dx || 1e-12), iy = 1 / (dy || 1e-12), iz = 1 / (dz || 1e-12);
  let best = far, sp = 0;
  stack[sp++] = 0;
  while (sp) {
    const m = stack[--sp], b = m * 6;
    let t0 = (box[b] - ox) * ix, t1 = (box[b + 3] - ox) * ix; if (t0 > t1) { const t = t0; t0 = t1; t1 = t; }
    let u0 = (box[b + 1] - oy) * iy, u1 = (box[b + 4] - oy) * iy; if (u0 > u1) { const t = u0; u0 = u1; u1 = t; }
    if (u0 > t0) t0 = u0; if (u1 < t1) t1 = u1;
    u0 = (box[b + 2] - oz) * iz; u1 = (box[b + 5] - oz) * iz; if (u0 > u1) { const t = u0; u0 = u1; u1 = t; }
    if (u0 > t0) t0 = u0; if (u1 < t1) t1 = u1;
    if (t1 < 0 || t0 > t1 || t0 > best) continue;
    const l = kid[m * 2];
    if (l >= 0) { stack[sp++] = l; stack[sp++] = kid[m * 2 + 1]; continue; }
    const a = -l - 1, c = kid[m * 2 + 1];
    for (let i = a; i < a + c; i++) {
      const k = ids[i] * 9;
      const ax = P[k], ay = P[k + 1], az = P[k + 2];
      const e1x = P[k + 3] - ax, e1y = P[k + 4] - ay, e1z = P[k + 5] - az, e2x = P[k + 6] - ax, e2y = P[k + 7] - ay, e2z = P[k + 8] - az;
      const px = dy * e2z - dz * e2y, py = dz * e2x - dx * e2z, pz = dx * e2y - dy * e2x;
      const det = e1x * px + e1y * py + e1z * pz;
      if (det > -1e-14 && det < 1e-14) continue;
      const inv = 1 / det, tx = ox - ax, ty = oy - ay, tz = oz - az;
      const u = (tx * px + ty * py + tz * pz) * inv;
      if (u < 0 || u > 1) continue;
      const qx = ty * e1z - tz * e1y, qy = tz * e1x - tx * e1z, qz = tx * e1y - ty * e1x;
      const v = (dx * qx + dy * qy + dz * qz) * inv;
      if (v < 0 || u + v > 1) continue;
      const t = (e2x * qx + e2y * qy + e2z * qz) * inv;
      if (t > 1e-5 && t < best) { if (any) return t; best = t; }
    }
  }
  return best;
}

/**
 * The shade of the model on the ground under it: for spots `step` apart, the
 * share of the sky it hides from each, 0…255, the rearmost row first. Indoors
 * the light has no shadows, and without this a vehicle hangs over the floor.
 */
export function ground(layers, {step = 0.06, edge = 0.55, fast = false, guest = () => false} = {}) {
  const T = tree(solid(layers, (n) => !guest(n))), b = [1e9, 1e9, -1e9, -1e9];
  for (let i = 0; i < T.P.length; i += 3) {
    if (T.P[i + 1] > 1.7) continue; // an antenna shades nothing
    b[0] = Math.min(b[0], T.P[i]); b[1] = Math.min(b[1], T.P[i + 2]); b[2] = Math.max(b[2], T.P[i]); b[3] = Math.max(b[3], T.P[i + 2]);
  }
  const nx = Math.ceil((b[2] - b[0] + 2 * edge) / step), nz = Math.ceil((b[3] - b[1] + 2 * edge) / step), x = (b[0] + b[2]) / 2, z = (b[1] + b[3]) / 2;
  const N = fast ? 40 : 160, far = 2.4, data = new Uint8Array(nx * nz), dirs = [];
  for (let i = 0; i < N; i++) { const u = (i + 0.5) / N, a = i * 2.399963229, r = Math.sqrt(u); dirs.push([r * Math.cos(a), Math.sqrt(1 - u), r * Math.sin(a)]); }
  const soft = (v) => { v = Math.min(1, Math.max(0, v)); return v * v * (3 - 2 * v); };
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const X = x + (i + 0.5 - nx / 2) * step, Z = z - (j + 0.5 - nz / 2) * step;
    let hid = 0;
    for (const d of dirs) { const t = hit(T, X, 0.004, Z, d[0], d[1], d[2], far) / far; hid += 1 - t * t * t; }
    const rim = Math.min(i + 0.5, nx - 0.5 - i, j + 0.5, nz - 0.5 - j) * step;
    data[j * nx + i] = Math.round(255 * hid / N * soft(rim / edge));
  }
  return {x, z, w: nx * step, d: nz * step, nx, nz, data};
}

/**
 * A trinket is smaller than the steps between the rays, and spots of light
 * fall on it: its corners get the best `a + b · normal` for what was measured
 * on all of them.
 */
export function even(L, val, node) {
  const own = [], A = Array.from({length: 4}, () => new Float64Array(5));
  for (let i = 0; i < val.length; i++) if (L.node[i] === node) own.push(i);
  const dir = (i) => [1, L.nor[i * 3], L.nor[i * 3 + 1], L.nor[i * 3 + 2]];
  for (const i of own) { const v = dir(i); for (let r = 0; r < 4; r++) { for (let c = 0; c < 4; c++) A[r][c] += v[r] * v[c]; A[r][4] += v[r] * val[i]; } }
  for (let r = 0; r < 4; r++) A[r][r] += 1e-3 * (own.length + 1);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) if (r !== c) { const k = A[r][c] / A[c][c]; for (let j = c; j < 5; j++) A[r][j] -= k * A[c][j]; }
  for (const i of own) val[i] = Math.round(Math.min(255, Math.max(0, dir(i).reduce((sum, v, r) => sum + v * A[r][4] / A[r][r], 0))));
}

/** {layer: Uint8Array} of the open sky at each corner. */
export function light(layers, nodes, {fast = false, detail = 0, known = null, guest = () => false} = {}) {
  const out = {};
  for (const [name, L] of Object.entries(layers)) out[name] = new Uint8Array(L.pos.length / 3).fill(255);
  if (fast || detail === 2) return out;
  // Which wheel a node belongs to, or −1.
  const wheelOf = nodes.map((n) => { let k = n; while (k) { const m = /^(spin|squash)_(\d+)$/.exec(k.name); if (m) return +m[2]; k = nodes.find((x) => x.name === k.parent); } return -1; });
  const wheels = [...new Set(wheelOf)].filter((w) => w >= 0);
  const whole = tree(solid(layers, (n) => !guest(n))), manned = tree(solid(layers, () => true));
  // All wheels are alike: the first one's own light would do, but the mirror is not exact; measure each.
  const own = new Map(wheels.map((w) => [w, tree(solid(layers, (n) => wheelOf[n] === w))]));
  const N = detail === 0 ? 72 : 40;
  // Directions over a half sphere, thicker round the normal (cosine).
  const dirs = [];
  for (let i = 0; i < N; i++) { const u = (i + 0.5) / N, a = i * 2.399963229; const r = Math.sqrt(u); dirs.push([r * Math.cos(a), r * Math.sin(a), Math.sqrt(1 - u)]); }
  for (const [name, L] of Object.entries(layers)) {
    if (name === 'glass') continue;
    const inside = name === 'int';
    const far = inside ? 0.75 : 0.9;
    const res = out[name], n = L.pos.length / 3, seen = new Map();
    for (let i = 0; i < n; i++) {
      const old = known?.(name, L, i);
      if (old) { res[i] = old[0]; continue; }
      const w = wheelOf[L.node[i]];
      // Neighbouring faces share their corners: each place and direction is measured once.
      const key = `${Math.round(L.pos[i * 3] * 1000)},${Math.round(L.pos[i * 3 + 1] * 1000)},${Math.round(L.pos[i * 3 + 2] * 1000)},${Math.round(L.nor[i * 3] * 40)},${Math.round(L.nor[i * 3 + 1] * 40)},${Math.round(L.nor[i * 3 + 2] * 40)},${w},${guest(L.node[i])}`;
      const was = seen.get(key);
      if (was !== undefined) { res[i] = was; continue; }
      const T = w >= 0 ? own.get(w) : guest(L.node[i]) ? manned : whole;
      const nx = L.nor[i * 3], ny = L.nor[i * 3 + 1], nz = L.nor[i * 3 + 2];
      const ox = L.pos[i * 3] + nx * 0.004, oy = L.pos[i * 3 + 1] + ny * 0.004, oz = L.pos[i * 3 + 2] + nz * 0.004;
      // A frame round the normal.
      const s = nz >= 0 ? 1 : -1, a = -1 / (s + nz), b = nx * ny * a;
      const tx = 1 + s * nx * nx * a, ty = s * b, tz = -s * nx, bx = b, by = s + ny * ny * a, bz = -ny;
      let open = 0;
      for (const [x, y, z] of dirs) {
        const t = hit(T, ox, oy, oz, tx * x + bx * y + nx * z, ty * x + by * y + ny * z, tz * x + bz * y + nz * z, far);
        const k = t / far;
        open += k >= 1 ? 1 : k * k * 0.9;
      }
      seen.set(key, res[i] = Math.round(255 * Math.min(1, open / N * 1.04)));
    }
  }
  return out;
}
