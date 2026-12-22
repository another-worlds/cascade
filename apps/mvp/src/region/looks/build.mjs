// A place's looks made of simple clean parts (boxes with cut edges, tubes,
// lathes, sheets), the same words as the Blender kit of the showcase
// (models/kit.py), but built here: the page and the light's baker
// (tools/bake-looks.mjs, plain Node) run the same code, so the light of every
// vertex lies in a small file and costs the lamps nothing.
//
// A look module exports `dress(B, P)`: `B` is a Build, `P` the place's data.
// Everything goes into a part (`B.part(name, {…})`): one mesh, one material.
//   sun   1: the page's sun and its shadows reach it, 0: a closed room
//   near  metres from its box within which it is drawn (absent: always)
//   far   true: drawn beyond 900 m too (the silhouette)
//   cast  throws the sun's shadow
//   spin  {c, axis, v}: the whole part turns round an axis through c
// Metres, x right, y up, −z forward; a yaw in degrees, + turns left.

const RAD = Math.PI / 180;

/** What a surface is: base colour (linear), roughness, metalness, glow on the page, pattern. The names and colours are the showcase's (models/kit.py). */
export const PATTERN = {paint: 0, plate: 1, grate: 2, hazard: 3, concrete: 4, steel: 5, wood: 6, cloth: 7, leaf: 8, gabion: 9, rock: 10, quilt: 11, soil: 12, ribs: 13, solar: 14, seams: 15, label: 16, room: 17, sacks: 18, knit: 19};
export const MAT = {
  wall: [[.36, .33, .29], .6, 0, 0, 'paint'], pale: [[.62, .58, .51], .55, 0, 0, 'paint'], white: [[.78, .77, .74], .5, 0, 0, 'paint'],
  dark: [[.075, .077, .08], .5, .25, 0, 'paint'], black: [[.012, .013, .014], .25, .1, 0, 'paint'], graphite: [[.035, .037, .041], .45, .3, 0, 'paint'],
  steel: [[.30, .31, .32], .38, .85, 0, 'steel'], brass: [[.55, .34, .17], .32, .9, 0, 'steel'], plate: [[.19, .187, .18], .42, .35, 0, 'plate'],
  grate: [[.10, .10, .105], .5, .6, 0, 'grate'], rubber: [[.02, .02, .021], .8, 0, 0, 'paint'], orange: [[.70, .23, .045], .5, 0, 0, 'paint'],
  hazard: [[.72, .47, .05], .55, 0, 0, 'hazard'], yellow: [[.72, .47, .05], .5, 0, 0, 'paint'], concrete: [[.31, .295, .27], .88, 0, 0, 'concrete'],
  teal: [[.05, .15, .155], .5, .1, 0, 'paint'], cloth: [[.16, .095, .06], .95, 0, 0, 'cloth'], linen: [[.62, .58, .50], .95, 0, 0, 'cloth'],
  blanket: [[.33, .095, .035], .95, 0, 0, 'cloth'], knit: [[.40, .33, .22], .97, 0, 0, 'knit'], leaf: [[.07, .14, .045], .85, 0, 0, 'leaf'],
  wood: [[.27, .145, .07], .48, 0, 0, 'wood'], stone: [[.42, .39, .35], .32, 0, 0, 'paint'], moon: [[.24, .232, .218], .95, 0, 0, 'rock'],
  soil: [[.21, .203, .19], .97, 0, 0, 'soil'], gabion: [[.27, .262, .247], .95, 0, 0, 'gabion'], sacks: [[.30, .275, .225], .95, 0, 0, 'sacks'],
  quilt: [[.55, .50, .42], .72, 0, 0, 'quilt'], ribs: [[.33, .34, .345], .5, .35, 0, 'ribs'], shell: [[.42, .43, .435], .48, .25, 0, 'seams'],
  sand: [[.46, .40, .31], .62, 0, 0, 'seams'], solar: [[.012, .02, .05], .22, .5, 0, 'solar'],
  warm: [[1, .79, .54], .5, 0, 3.0, 'paint'], cold: [[.82, .92, 1], .5, 0, 2.7, 'paint'], amber: [[1, .42, .08], .5, 0, 2.0, 'paint'],
  red: [[1, .06, .03], .5, 0, 1.8, 'paint'], green: [[.12, 1, .35], .5, 0, 1.5, 'paint'], cyan: [[.25, .85, 1], .5, 0, 1.1, 'paint'],
  heat: [[1, .30, .06], .5, 0, 2.4, 'paint'], room: [[1, .8, .55], .5, 0, 1, 'room'],
};

const S8 = (v) => Math.max(0, Math.min(255, Math.round(Math.sqrt(Math.max(0, v)) * 255)));
const U8 = (v) => Math.max(0, Math.min(255, Math.round(v * 255)));
/** The glow is kept in a byte as a share of this. */
export const GLOW_MAX = 8;

const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const len = (a) => Math.hypot(a[0], a[1], a[2]);
const norm = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const vec = {cross, sub, add, mul, len, norm, dot};

/** Deterministic random numbers. */
export function rng(seed) {
  let a = seed | 0;
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The columns of a turn: yaw about y, then pitch about x, then roll about z (degrees), as the body's. */
function turn(yaw = 0, pitch = 0, roll = 0) {
  const cy = Math.cos(yaw * RAD), sy = Math.sin(yaw * RAD), cp = Math.cos(pitch * RAD), sp = Math.sin(pitch * RAD), cr = Math.cos(roll * RAD), sr = Math.sin(roll * RAD);
  // R = Ry · Rx · Rz
  return [
    [cy * cr + sy * sp * sr, cp * sr, -sy * cr + cy * sp * sr],
    [-cy * sr + sy * sp * cr, cp * cr, sy * sr + cy * sp * cr],
    [sy * cp, -sp, cy * cp],
  ];
}

export class Build {
  constructor(id) {
    this.id = id;
    this.parts = new Map();
    this.cur = null;
    this.grid = 1e9;        // the largest cell of a face in the part being built
    this.M = [[1, 0, 0], [0, 1, 0], [0, 0, 1], [0, 0, 0]]; // columns x, y, z and the origin
    this.stack = [];
    this.emitters = [];     // what lights the bake
    this.lights = [];       // PointLight / SpotLight sources of the page
    this.steams = [];       // steam over kettles and pots
    this.halos = [];        // soft round glows of lamps
    this.pools = [];        // light on the open ground
    this.marks = [];        // what is trodden into the ground
    this.labels = [];       // texts and pictures; their quads lie in the part 'labels'
    this.glass = [];
    this.probes = [];       // points whose light people stand in
    this.fills = [];        // {min, max, c}: a room's own soft light
    this.shades = [];       // boxes that only shade the bake
    this.tick = [];         // moving things of the page: (dt, t, eye) => …
    this.doors = [];
    this.fixed = 1;
  }

  // ----- where things go

  part(name, o = {}) {
    if (!this.parts.has(name)) this.parts.set(name, {name, sun: 0, cast: false, near: null, far: false, grid: 0.7, move: false, ...o, pos: [], nor: [], col: [], par: [], uv: null, mv: null, idx: []});
    this.cur = this.parts.get(name);
    this.grid = this.cur.grid;
    return this;
  }
  /** Run `fn` with the origin at `p`, turned. */
  at(p, yaw, fn, pitch = 0, roll = 0) {
    const M = this.M, R = turn(yaw, pitch, roll);
    this.stack.push(M);
    const d = (v) => [M[0][0] * v[0] + M[1][0] * v[1] + M[2][0] * v[2], M[0][1] * v[0] + M[1][1] * v[1] + M[2][1] * v[2], M[0][2] * v[0] + M[1][2] * v[1] + M[2][2] * v[2]];
    this.M = [d(R[0]), d(R[1]), d(R[2]), add(d(p), M[3])];
    fn();
    this.M = this.stack.pop();
    return this;
  }
  /** A point and a direction of the current frame in the place's. */
  P(p) { const M = this.M; return [M[0][0] * p[0] + M[1][0] * p[1] + M[2][0] * p[2] + M[3][0], M[0][1] * p[0] + M[1][1] * p[1] + M[2][1] * p[2] + M[3][1], M[0][2] * p[0] + M[1][2] * p[1] + M[2][2] * p[2] + M[3][2]]; }
  D(p) { const M = this.M; return [M[0][0] * p[0] + M[1][0] * p[1] + M[2][0] * p[2], M[0][1] * p[0] + M[1][1] * p[1] + M[2][1] * p[2], M[0][2] * p[0] + M[1][2] * p[1] + M[2][2] * p[2]]; }

  // ----- vertices

  /** A material by its name, or [name, {tint, rough, glow, …}]. */
  mat(m) {
    let o = null;
    // [[name, {…}], {…}]: a shade of a shade.
    if (Array.isArray(m) && Array.isArray(m[0])) { const a = m[0][1] ?? {}, b = m[1] ?? {}, k = (t, i) => (t === undefined ? 1 : typeof t === 'number' ? t : t[i]); m = [m[0][0], {...a, ...b, tint: [0, 1, 2].map((i) => k(a.tint, i) * k(b.tint, i))}]; }
    if (Array.isArray(m) && typeof m[0] === 'string') { o = m[1]; m = m[0]; }
    const d = MAT[m];
    if (!d) throw new Error(`no material ${m}`);
    const t = o?.tint, e = o?.color ?? d[0], c = t ? (typeof t === 'number' ? mul(e, t) : [e[0] * t[0], e[1] * t[1], e[2] * t[2]]) : e;
    const glow = o?.glow ?? d[3];
    return {col: [S8(c[0]), S8(c[1]), S8(c[2]), PATTERN[o?.pattern ?? d[4]]], par: [U8(o?.rough ?? d[1]), U8(o?.metal ?? d[2]), U8(glow / GLOW_MAX)], c, glow};
  }
  v(p, n, m) {
    const q = this.cur, w = this.P(p), d = this.D(n);
    q.pos.push(w[0], w[1], w[2]);
    q.nor.push(d[0], d[1], d[2]);
    q.col.push(m.col[0], m.col[1], m.col[2], m.col[3]);
    q.par.push(m.par[0], m.par[1], m.par[2], (this.sunNow ?? q.sun) ? 255 : 0);
    if (q.move) q.mv.push(...this.mvNow);
    return q.pos.length / 3 - 1;
  }
  t(a, b, c) { this.cur.idx.push(a, b, c); }

  // ----- parts

  /**
   * A box from corner a to corner b. o: {cut: the broken edge, m (0: sharp),
   * grid: the largest cell, skip: faces that nobody sees, a string of
   * x X y Y z Z (small: the low side)}.
   */
  box(mat, a, b, o = {}) {
    const m = this.mat(mat), lo = [0, 1, 2].map((i) => Math.min(a[i], b[i])), hi = [0, 1, 2].map((i) => Math.max(a[i], b[i]));
    const c = [0, 1, 2].map((i) => (lo[i] + hi[i]) / 2), h = [0, 1, 2].map((i) => (hi[i] - lo[i]) / 2);
    if (Math.min(...h) < 1e-5) return this;
    const k = Math.min(o.cut ?? 0.012, Math.min(...h) * 0.7), g = o.grid ?? this.grid, skip = o.skip ?? '';
    const n = h.map((v) => Math.max(1, Math.min(o.max ?? 60, Math.ceil((2 * v - 1e-6) / g))));
    const start = [];
    const at3 = (i, s, ax, iu, iv) => { // vertex (iu, iv) of face i
      const nu = n[(ax + 1) % 3]; return start[i] + iv * (nu + 1) + iu;
    };
    const F = [];
    for (let ax = 0; ax < 3; ax++) for (const s of [1, -1]) F.push([ax, s]);
    const NAMES = ['X', 'x', 'Y', 'y', 'Z', 'z'];
    F.forEach(([ax, s], i) => {
      if (skip.includes(NAMES[i])) { start[i] = -1; return; }
      const u = (ax + 1) % 3, v = (ax + 2) % 3, nu = n[u], nv = n[v], N = [0, 0, 0];
      N[ax] = s;
      for (let q = 0; q <= nv; q++) for (let r = 0; r <= nu; r++) {
        const p = [0, 0, 0];
        p[ax] = c[ax] + s * h[ax]; p[u] = c[u] - (h[u] - k) + 2 * (h[u] - k) * r / nu; p[v] = c[v] - (h[v] - k) + 2 * (h[v] - k) * q / nv;
        const id = this.v(p, N, m);
        if (q === 0 && r === 0) start[i] = id;
      }
      for (let q = 0; q < nv; q++) for (let r = 0; r < nu; r++) {
        const A = start[i] + q * (nu + 1) + r, B = A + 1, C = B + nu + 1, D = A + nu + 1;
        if (s > 0) { this.t(A, B, C); this.t(A, C, D); } else { this.t(A, C, B); this.t(A, D, C); }
      }
    });
    if (k < 0.0006) return this;
    // The broken edges: strips between the borders of two faces.
    const id = (ax, s) => ax * 2 + (s > 0 ? 0 : 1);
    /** Vertex of face (ax, s) at the border where axis b has sign sb, at step t along axis c. */
    const border = (ax, s, b, sb, cAx, t) => {
      const u = (ax + 1) % 3, bi = sb > 0 ? n[b] : 0;
      return u === b ? at3(id(ax, s), s, ax, bi, t) : at3(id(ax, s), s, ax, t, bi);
    };
    for (let ax = 0; ax < 3; ax++) {
      const bx = (ax + 1) % 3, cx = (ax + 2) % 3;
      for (const sa of [1, -1]) for (const sb of [1, -1]) {
        if (start[id(ax, sa)] < 0 || start[id(bx, sb)] < 0) continue;
        for (let t = 0; t < n[cx]; t++) {
          const A = border(ax, sa, bx, sb, cx, t), B = border(ax, sa, bx, sb, cx, t + 1), C = border(bx, sb, ax, sa, cx, t + 1), D = border(bx, sb, ax, sa, cx, t);
          if (sa * sb > 0) { this.t(A, D, C); this.t(A, C, B); } else { this.t(A, C, D); this.t(A, B, C); }
        }
      }
    }
    for (const sx of [1, -1]) for (const sy of [1, -1]) for (const sz of [1, -1]) {
      if (start[id(0, sx)] < 0 || start[id(1, sy)] < 0 || start[id(2, sz)] < 0) continue;
      const A = border(0, sx, 1, sy, 2, sz > 0 ? n[2] : 0), B = border(1, sy, 0, sx, 2, sz > 0 ? n[2] : 0), C = border(2, sz, 0, sx, 1, sy > 0 ? n[1] : 0);
      if (sx * sy * sz > 0) this.t(A, B, C); else this.t(A, C, B);
    }
    return this;
  }
  /** A box by its centre and size, turned (degrees). */
  obox(mat, c, s, yaw = 0, pitch = 0, roll = 0, o = {}) {
    return this.at(c, yaw, () => this.box(mat, [-s[0] / 2, -s[1] / 2, -s[2] / 2], [s[0] / 2, s[1] / 2, s[2] / 2], o), pitch, roll);
  }
  /** Four corners, counter-clockwise from the side it is seen from; cut into cells for the light. */
  quad(mat, a, b, c, d, o = {}) {
    const m = this.mat(mat), g = o.grid ?? this.grid, N = norm(cross(sub(b, a), sub(d, a)));
    const nu = Math.max(1, Math.min(160, Math.ceil(Math.max(len(sub(b, a)), len(sub(c, d))) / g - 1e-6))), nv = Math.max(1, Math.min(160, Math.ceil(Math.max(len(sub(d, a)), len(sub(c, b))) / g - 1e-6)));
    const base = this.cur.pos.length / 3;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const u = i / nu, w = j / nv;
      this.v([0, 1, 2].map((k) => (a[k] * (1 - u) + b[k] * u) * (1 - w) + (d[k] * (1 - u) + c[k] * u) * w), N, m);
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const q = base + j * (nu + 1) + i; this.t(q, q + 1, q + nu + 2); this.t(q, q + nu + 2, q + nu + 1); }
    return this;
  }
  /** A tube from p to q. o: {n: sides, r2: the other end's radius, caps, grid} */
  tube(mat, p, q, r, o = {}) {
    const m = this.mat(mat), d = sub(q, p), L = len(d);
    if (L < 1e-6) return this;
    const y = norm(d), x = norm(cross(Math.abs(y[1]) < 0.99 ? [0, 1, 0] : [1, 0, 0], y)), z = cross(x, y), n = o.n ?? (r > 0.25 ? 20 : r > 0.06 ? 12 : 8), r2 = o.r2 ?? r;
    const rows = Math.max(1, Math.min(60, Math.ceil(L / (o.grid ?? this.grid) - 1e-6))), base = this.cur.pos.length / 3, sl = (r - r2) / L;
    for (let j = 0; j <= rows; j++) for (let i = 0; i <= n; i++) {
      const a = i / n * Math.PI * 2, t = j / rows, R = r + (r2 - r) * t, cs = Math.cos(a), sn = Math.sin(a), e = add(mul(z, cs), mul(x, sn));
      this.v(add(add(p, mul(d, t)), mul(e, R)), norm(add(e, mul(y, sl))), m);
    }
    for (let j = 0; j < rows; j++) for (let i = 0; i < n; i++) { const a = base + j * (n + 1) + i; this.t(a, a + 1, a + n + 2); this.t(a, a + n + 2, a + n + 1); }
    if (o.caps !== false) for (const [t, R, s] of [[0, r, -1], [1, r2, 1]]) {
      if (R < 0.002) continue;
      const c0 = add(p, mul(d, t)), N = mul(y, s), k = this.v(c0, N, m);
      for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2; this.v(add(c0, mul(add(mul(z, Math.cos(a)), mul(x, Math.sin(a))), R)), N, m); }
      for (let i = 0; i < n; i++) s > 0 ? this.t(k, k + 1 + i, k + 2 + i) : this.t(k, k + 2 + i, k + 1 + i);
    }
    return this;
  }
  /** A pipe through points with round elbows. */
  pipe(mat, pts, r, o = {}) {
    const R = o.bend ?? r * 2.4, line = [pts[0]];
    for (let i = 1; i + 1 < pts.length; i++) {
      const a = norm(sub(pts[i - 1], pts[i])), b = norm(sub(pts[i + 1], pts[i])), co = Math.max(-1, Math.min(1, dot(a, b)));
      const cut = Math.min(R / Math.max(0.05, Math.tan(Math.acos(co) / 2)), len(sub(pts[i - 1], pts[i])) * 0.48, len(sub(pts[i + 1], pts[i])) * 0.48);
      const p0 = add(pts[i], mul(a, cut)), p1 = add(pts[i], mul(b, cut)), k = o.steps ?? 4;
      for (let j = 0; j <= k; j++) { const t = j / k; line.push(add(add(mul(p0, (1 - t) ** 2), mul(pts[i], 2 * t * (1 - t))), mul(p1, t * t))); }
    }
    line.push(pts[pts.length - 1]);
    return this.sweep(mat, line, r, o);
  }
  /** A round section along a line of points. */
  sweep(mat, line, r, o = {}) {
    const m = this.mat(mat), n = o.n ?? (r > 0.06 ? 12 : r > 0.02 ? 8 : 6), g = o.grid ?? this.grid;
    // Long straight runs are cut for the light.
    const L = [line[0]];
    for (let i = 1; i < line.length; i++) { const d = sub(line[i], line[i - 1]), k = Math.max(1, Math.ceil(len(d) / g - 1e-6)); if (len(d) < 1e-6) continue; for (let j = 1; j <= k; j++) L.push(add(line[i - 1], mul(d, j / k))); }
    let x = null;
    const base = this.cur.pos.length / 3;
    L.forEach((p, i) => {
      const y = norm(sub(L[Math.min(L.length - 1, i + 1)], L[Math.max(0, i - 1)]));
      x = x ? norm(sub(x, mul(y, dot(x, y)))) : norm(cross(Math.abs(y[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], y));
      const z = cross(x, y);
      for (let k = 0; k <= n; k++) { const a = k / n * Math.PI * 2, e = add(mul(z, Math.cos(a)), mul(x, Math.sin(a))); this.v(add(p, mul(e, r)), e, m); }
    });
    for (let i = 0; i + 1 < L.length; i++) for (let k = 0; k < n; k++) { const a = base + i * (n + 1) + k; this.t(a, a + 1, a + n + 2); this.t(a, a + n + 2, a + n + 1); }
    return this;
  }
  /** A ball, or an egg with three radii. */
  ball(mat, c, r, o = {}) {
    const R = Array.isArray(r) ? r : [r, r, r], n = o.n ?? 14, k = o.rows ?? Math.max(4, n >> 1), m = this.mat(mat), base = this.cur.pos.length / 3, from = o.from ?? 0, to = o.to ?? 1;
    for (let j = 0; j <= k; j++) for (let i = 0; i <= n; i++) {
      const a = i / n * Math.PI * 2, f = Math.PI * ((from + (to - from) * j / k) - 0.5), cf = Math.cos(f), sf = Math.sin(f), e = [Math.sin(a) * cf, sf, Math.cos(a) * cf];
      this.v([c[0] + e[0] * R[0], c[1] + e[1] * R[1], c[2] + e[2] * R[2]], norm([e[0] / R[0], e[1] / R[1], e[2] / R[2]]), m);
    }
    for (let j = 0; j < k; j++) for (let i = 0; i < n; i++) { const a = base + j * (n + 1) + i; this.t(a, a + 1, a + n + 2); this.t(a, a + n + 2, a + n + 1); }
    return this;
  }
  /** A turned body: profile [[r, y], …] from below up, round the y axis of the frame at c. */
  lathe(mat, c, prof, o = {}) {
    const n = o.n ?? 20, a0 = o.a0 ?? 0, a1 = o.a1 ?? Math.PI * 2;
    return this.sheet(mat, n, prof.length - 1, (u, w) => { const a = a0 + (a1 - a0) * u, [r, y] = prof[Math.round(w * (prof.length - 1))]; return [c[0] + Math.sin(a) * r, c[1] + y, c[2] + Math.cos(a) * r]; }, o);
  }
  /**
   * A soft or bent surface: f(u, v) → point, u and v 0…1; seen from the side
   * that (∂u × ∂v) looks to. `two`: a second face behind it. `flat`: facets.
   */
  sheet(mat, nu, nv, f, o = {}) {
    const m = this.mat(mat), P = [];
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) P.push(f(i / nu, j / nv));
    const at = (i, j) => P[j * (nu + 1) + i];
    const ringU = len(sub(at(0, nv >> 1), at(nu, nv >> 1))) < 1e-4;
    const N = (i, j) => {
      const e = 0.5;
      void e;
      const a = at(ringU ? (i - 1 + nu) % nu : Math.max(0, i - 1), j), b = at(ringU ? (i + 1) % nu : Math.min(nu, i + 1), j), c = at(i, Math.max(0, j - 1)), d = at(i, Math.min(nv, j + 1));
      let q = cross(sub(b, a), sub(d, c));
      if (len(q) < 1e-9) { const jj = j === 0 ? 1 : j === nv ? nv - 1 : j; q = cross(sub(at(ringU ? (i + 1) % nu : Math.min(nu, i + 1), jj), at(ringU ? (i - 1 + nu) % nu : Math.max(0, i - 1), jj)), sub(at(i, Math.min(nv, jj + 1)), at(i, Math.max(0, jj - 1)))); }
      return norm(q);
    };
    for (const s of o.two ? [1, -1] : [1]) {
      if (o.flat) {
        for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) for (const t of [[[i, j], [i + 1, j], [i + 1, j + 1]], [[i, j], [i + 1, j + 1], [i, j + 1]]]) {
          const q = t.map(([a, b]) => at(a, b)), e = cross(sub(q[1], q[0]), sub(q[2], q[0]));
          if (len(e) < 1e-9) continue;
          const nn = mul(norm(e), s), k = q.map((p) => this.v(p, nn, m));
          s > 0 ? this.t(k[0], k[1], k[2]) : this.t(k[0], k[2], k[1]);
        }
        continue;
      }
      const base = this.cur.pos.length / 3;
      for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) this.v(at(i, j), mul(N(i, j), s), m);
      for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = base + j * (nu + 1) + i, b = a + 1, c = b + nu + 1, d = a + nu + 1; if (s > 0) { this.t(a, b, c); this.t(a, c, d); } else { this.t(a, c, b); this.t(a, d, c); } }
    }
    return this;
  }
  /** A cushion: a box with blown-up sides. size [w, h, d], `p` how square (2 round … 8 boxy). */
  cushion(mat, c, size, yaw = 0, o = {}) {
    const n = o.n ?? 16, k = o.rows ?? 8, e = 2 / (o.p ?? 5), pw = (x, q) => Math.sign(x) * Math.abs(x) ** q, ey = 2 / (o.py ?? 2.6);
    return this.at(c, yaw, () => this.sheet(mat, n, k, (u, w) => {
      const a = u * Math.PI * 2, f = Math.PI * (w - 0.5), cf = pw(Math.cos(f), ey), sf = pw(Math.sin(f), ey);
      return [pw(Math.sin(a), e) * cf * size[0] / 2, sf * size[1] / 2, pw(Math.cos(a), e) * cf * size[2] / 2];
    }), o.pitch ?? 0, o.roll ?? 0);
  }
  /** A flat outline (counter-clockwise from above, convex or star-shaped round its middle) raised from y0 to y1. */
  prism(mat, pts, y0, y1, o = {}) {
    const m = this.mat(mat), n = pts.length, c = pts.reduce((s, p) => [s[0] + p[0] / n, s[1] + p[1] / n], [0, 0]);
    for (const [y, s] of [[y1, 1], ...(o.bottom ? [[y0, -1]] : [])]) {
      const k = this.v([c[0], y, c[1]], [0, s, 0], m);
      pts.forEach((p) => this.v([p[0], y, p[1]], [0, s, 0], m));
      for (let i = 0; i < n; i++) s > 0 ? this.t(k, k + 1 + (i + 1) % n, k + 1 + i) : this.t(k, k + 1 + i, k + 1 + (i + 1) % n);
    }
    for (let i = 0; i < n; i++) { const a = pts[i], b = pts[(i + 1) % n]; this.quad(mat, [b[0], y0, b[1]], [a[0], y0, a[1]], [a[0], y1, a[1]], [b[0], y1, b[1]], o); }
    return this;
  }

  // ----- light

  /** A glowing box with its light in the bake. `dir`: the way it shines [x, y, z] (absent: all round), `power`: the radiance of the bake. */
  lamp(mat, a, b, {dir = [0, -1, 0], power = 40, cut = 0.004, halo = 0, box = true, shine = 1} = {}) {
    const m = this.mat(mat);
    if (box) this.box(mat, a, b, {cut, grid: 1e9});
    const c = [0, 1, 2].map((i) => (a[i] + b[i]) / 2), h = [0, 1, 2].map((i) => Math.abs(b[i] - a[i]) / 2), L = mul(m.c, power * shine);
    if (dir) {
      const ax = dir.findIndex((v) => Math.abs(v) > 0.5), s = Math.sign(dir[ax]), u = (ax + 1) % 3, w = (ax + 2) % 3, U = [0, 0, 0], W = [0, 0, 0];
      U[u] = h[u]; W[w] = h[w];
      const p = c.slice(); p[ax] += s * (h[ax] + 0.012);
      this.emitters.push({p: this.P(p), n: this.D(dir), u: this.D(U), w: this.D(W), L});
    } else this.emitters.push({p: this.P(c), n: null, r: Math.max(...h) + 0.02, I: mul(L, 2 * (h[0] * h[1] + h[1] * h[2] + h[0] * h[2]))});
    if (halo) this.halo(c, m.c, halo);
    return this;
  }
  /** A light of the bake alone: a small ball of strength I (irradiance over pi at one metre), or a cone of it. */
  shineAt(p, color, I, {dir = null, angle = 60, r = 0.06} = {}) {
    this.emitters.push({p: this.P(p), n: null, r, I: mul(color, I * Math.PI), ...(dir ? {dir: norm(this.D(dir)), cos: Math.cos(angle * RAD)} : {})});
    return this;
  }
  /** A soft glow round a lamp: size in metres. */
  /** Steam that rises from p: `h` metres high, `r` the size of a puff at the end, `n` puffs, `k` how thick. */
  steam(p, {h = 0.5, r = 0.16, n = 9, k = 0.12} = {}) { this.steams.push({p: this.P(p), h, r, n, k}); return this; }
  halo(p, color, size, o = {}) { this.halos.push({p: this.P(p), c: color, size, ...o}); return this; }
  /** A lamp of the page for what is not baked: things, people, the hands. */
  light(p, color, power, reach, o = {}) { this.lights.push({p: this.P(p), color, power, reach, ...o, ...(o.to ? {to: this.P(o.to)} : {})}); return this; }
  /** Light lying on the open ground: a soft disc r metres wide (an oval with `rz`). */
  pool(x, z, r, color, k = 1, o = {}) { const p = this.P([x, 0, z]); this.pools.push({x: p[0], z: p[2], r, rz: o.rz ?? r, yaw: o.yaw ?? 0, c: color, k, y: p[1] + (o.y ?? 0)}); return this; }
  /** A point where somebody stands: the light there is kept for the page. */
  probe(id, p, sun = 0) { this.probes.push({id, p: this.P(p), sun}); return this; }

  // ----- texts

  /**
   * A text or a picture on a flat plate. `look`: [x, y, z] the way it faces
   * (level), or {yaw, pitch}. style: {fg, bg, glow, weight, size, align,
   * draw(g, w, h)}. The quad joins the part 'labels' (or `part`).
   */
  label(text, p, look, w, h, style = {}) {
    const was = this.cur, wasG = this.grid;
    this.part(style.part ?? (was?.sun ? 'labels_out' : 'labels'), {sun: was?.sun ?? 0, near: style.near ?? (was?.sun ? null : was?.near), grid: 1e9, label: true, far: !!style.far});
    const yaw = Array.isArray(look) ? Math.atan2(look[0], look[2]) / RAD : look.yaw, q = this.cur, from = q.pos.length / 3;
    this.at(p, yaw, () => {
      this.quad(['white', {glow: style.glow ?? 0, rough: style.rough ?? 0.6, pattern: 'label', ...(style.color ? {color: style.color} : {})}], [-w / 2, -h / 2, 0.004], [w / 2, -h / 2, 0.004], [w / 2, h / 2, 0.004], [-w / 2, h / 2, 0.004], {grid: 1e9});
    }, look.pitch ?? 0, look.roll ?? 0);
    this.labels.push({text, w, h, style, part: q.name, from});
    this.cur = was; this.grid = wasG;
    return this;
  }
  /** Wheel ruts along points [x, z]. */
  ruts(pts, w = 2.6, k = 1) { this.marks.push({kind: 'ruts', pts, w, k}); return this; }
  /** Ground trodden by boots round (x, z). */
  trodden(x, z, rx, rz = rx, k = 1, yaw = 0) { this.marks.push({kind: 'boots', x, z, rx, rz, k, yaw}); return this; }
  /** A pane of glass between two corners (thin along one axis). */
  pane(a, b, o = {}) { this.glass.push({a: this.P(a), b: this.P(b), ...o}); return this; }

  /** Put what is made in `fn` on door leaf number `i`, which slides by `d` (metres) when it opens. */
  leaf(i, d, fn) {
    const was = this.cur, g = this.grid;
    this.part('doors', {sun: 0, near: 120, grid: 1e9, move: true});
    this.cur.mv ??= [];
    const w = this.D(d);
    this.mvNow = [w[0], w[1], w[2], i];
    fn();
    this.cur = was; this.grid = g;
    return this;
  }

  /** Counts, for the budget. */
  stats() {
    const out = {};
    for (const p of this.parts.values()) out[p.name] = {verts: p.pos.length / 3, tris: p.idx.length / 3};
    return out;
  }
}

/** A short number that changes when the geometry does: the baked light is only used on the geometry it was made for. */
export function hashOf(part) {
  let h = 2166136261 ^ part.idx.length;
  const p = part.pos;
  for (let i = 0; i < p.length; i += 1) { h ^= Math.round(p[i] * 512) | 0; h = Math.imul(h, 16777619); }
  return h >>> 0;
}
