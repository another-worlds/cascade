// The light of the district's places, made once and kept with the page:
//
//   node apps/mvp/tools/bake-looks.mjs [--only=hostel,camp] [--rays=64] [--check]
//
// It runs the same look modules as the page (src/region/looks/*.mjs), traces
// the lamps they name against the same triangles (shadows, then the light that
// walls give each other) and writes one colour a vertex into
// models/looks_light.bin with its head models/looks_light.json. The page uses
// it only for a part whose geometry has not changed since (a hash): after a
// change of a look run this again, or that part gets the plain light of its
// lamps without shadows. `--check` says which parts are out of date.
import {readFileSync, writeFileSync, existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {dirname, join} from 'node:path';
import {cpus} from 'node:os';
import {Worker, isMainThread, parentPort, workerData} from 'node:worker_threads';
import {LOOKS, dressed} from '../src/region/looks/index.mjs';
import {hashOf} from '../src/region/looks/build.mjs';

const HERE = dirname(fileURLToPath(import.meta.url)), ROOT = join(HERE, '../../..');
const PLACES = JSON.parse(readFileSync(join(ROOT, 'crates/cascade-core/data/mvp-region-places.json'), 'utf8'));
const BIN = join(HERE, '../models/looks_light.bin'), HEAD = join(HERE, '../models/looks_light.json');
const arg = (n, d) => { const a = process.argv.find((s) => s === `--${n}` || s.startsWith(`--${n}=`)); return a ? (a.includes('=') ? a.slice(a.indexOf('=') + 1) : true) : d; };
const only = arg('only', null)?.split(','), RAYS = workerData?.rays ?? +arg('rays', 64), RANGE = 4, HANDS = Math.max(1, Math.min(+arg('threads', 6), cpus().length - 2));

// ---------- triangles and rays ----------

class Tree {
  constructor(tri) {
    const n = tri.length / 9, order = new Uint32Array(n), cen = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { order[i] = i; for (let a = 0; a < 3; a++) cen[i * 3 + a] = (tri[i * 9 + a] + tri[i * 9 + 3 + a] + tri[i * 9 + 6 + a]) / 3; }
    const box = [], kids = [];
    const build = (lo, hi) => {
      const id = box.length / 6, b = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9], c = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9];
      for (let k = lo; k < hi; k++) { const t = order[k] * 9; for (let v = 0; v < 9; v += 3) for (let a = 0; a < 3; a++) { const x = tri[t + v + a]; if (x < b[a]) b[a] = x; if (x > b[a + 3]) b[a + 3] = x; } for (let a = 0; a < 3; a++) { const x = cen[order[k] * 3 + a]; if (x < c[a]) c[a] = x; if (x > c[a + 3]) c[a + 3] = x; } }
      box.push(...b); kids.push(0, 0);
      let ax = 0; for (let a = 1; a < 3; a++) if (c[a + 3] - c[a] > c[ax + 3] - c[ax]) ax = a;
      if (hi - lo <= 4 || c[ax + 3] - c[ax] < 1e-6) { kids[id * 2] = -lo - 1; kids[id * 2 + 1] = hi - lo; return id; }
      // Where the two halves' surfaces cost least (12 bins).
      const B = 12, w = (c[ax + 3] - c[ax]) / B, cnt = new Uint32Array(B), bb = Array.from({length: B}, () => [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]);
      const bin = (i) => Math.min(B - 1, Math.floor((cen[i * 3 + ax] - c[ax]) / w));
      for (let k = lo; k < hi; k++) { const i = order[k], q = bb[bin(i)]; cnt[bin(i)]++; for (let v = 0; v < 9; v += 3) for (let a = 0; a < 3; a++) { const x = tri[i * 9 + v + a]; if (x < q[a]) q[a] = x; if (x > q[a + 3]) q[a + 3] = x; } }
      const area = (q) => { const d = [q[3] - q[0], q[4] - q[1], q[5] - q[2]]; return d[0] < 0 ? 0 : d[0] * d[1] + d[1] * d[2] + d[2] * d[0]; };
      const join2 = (p, q) => [0, 1, 2, 3, 4, 5].map((a) => (a < 3 ? Math.min(p[a], q[a]) : Math.max(p[a], q[a])));
      let best = 1e30, cut = -1;
      for (let s = 1; s < B; s++) {
        let l = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9], r = l.slice(), nl = 0, nr = 0;
        for (let q = 0; q < s; q++) if (cnt[q]) { l = join2(l, bb[q]); nl += cnt[q]; }
        for (let q = s; q < B; q++) if (cnt[q]) { r = join2(r, bb[q]); nr += cnt[q]; }
        if (!nl || !nr) continue;
        const cost = area(l) * nl + area(r) * nr;
        if (cost < best) { best = cost; cut = s; }
      }
      let mid = lo;
      if (cut > 0) { let j = hi - 1; mid = lo; while (mid <= j) { if (bin(order[mid]) < cut) mid++; else { const t = order[mid]; order[mid] = order[j]; order[j] = t; j--; } } }
      if (mid === lo || mid === hi) { const s = order.subarray(lo, hi); s.sort((p, q) => cen[p * 3 + ax] - cen[q * 3 + ax]); mid = (lo + hi) >> 1; }
      const l = build(lo, mid), r = build(mid, hi);
      kids[id * 2] = l; kids[id * 2 + 1] = r;
      return id;
    };
    build(0, n);
    this.box = new Float32Array(box); this.kids = new Int32Array(kids); this.order = order;
    // Corner and two edges of each triangle, in the tree's order.
    this.T = new Float32Array(n * 9);
    for (let k = 0; k < n; k++) { const t = order[k] * 9; for (let a = 0; a < 3; a++) { this.T[k * 9 + a] = tri[t + a]; this.T[k * 9 + 3 + a] = tri[t + 3 + a] - tri[t + a]; this.T[k * 9 + 6 + a] = tri[t + 6 + a] - tri[t + a]; } }
    this.stack = new Int32Array(128);
    this.t = 0; this.i = -1; this.u = 0; this.v = 0; this.back = false;
  }
  /** The nearest triangle on a ray (any: the first found is enough). */
  cast(ox, oy, oz, dx, dy, dz, far, any) {
    const {box, kids, T, stack} = this, ix = 1 / (dx || 1e-12), iy = 1 / (dy || 1e-12), iz = 1 / (dz || 1e-12);
    let sp = 0, best = far, found = -1, bu = 0, bv = 0, bk = false;
    stack[sp++] = 0;
    while (sp) {
      const n = stack[--sp], b = n * 6;
      const x0 = (box[b] - ox) * ix, x1 = (box[b + 3] - ox) * ix, y0 = (box[b + 1] - oy) * iy, y1 = (box[b + 4] - oy) * iy, z0 = (box[b + 2] - oz) * iz, z1 = (box[b + 5] - oz) * iz;
      const lo = Math.max(x0 < x1 ? x0 : x1, y0 < y1 ? y0 : y1, z0 < z1 ? z0 : z1, 0), hi = Math.min(x0 > x1 ? x0 : x1, y0 > y1 ? y0 : y1, z0 > z1 ? z0 : z1, best);
      if (lo > hi) continue;
      const k = kids[n * 2];
      if (k >= 0) { stack[sp++] = k; stack[sp++] = kids[n * 2 + 1]; continue; }
      for (let q = -k - 1, e = q + kids[n * 2 + 1]; q < e; q++) {
        const t = q * 9, e1x = T[t + 3], e1y = T[t + 4], e1z = T[t + 5], e2x = T[t + 6], e2y = T[t + 7], e2z = T[t + 8];
        const px = dy * e2z - dz * e2y, py = dz * e2x - dx * e2z, pz = dx * e2y - dy * e2x, det = e1x * px + e1y * py + e1z * pz;
        if (det > -1e-12 && det < 1e-12) continue;
        const f = 1 / det, sx = ox - T[t], sy = oy - T[t + 1], sz = oz - T[t + 2], u = f * (sx * px + sy * py + sz * pz);
        if (u < 0 || u > 1) continue;
        const qx = sy * e1z - sz * e1y, qy = sz * e1x - sx * e1z, qz = sx * e1y - sy * e1x, v = f * (dx * qx + dy * qy + dz * qz);
        if (v < 0 || u + v > 1) continue;
        const w = f * (e2x * qx + e2y * qy + e2z * qz);
        if (w <= 1e-4 || w >= best) continue;
        if (any) return true;
        best = w; found = q; bu = u; bv = v; bk = det < 0;
      }
    }
    if (any) return false;
    this.t = best; this.i = found < 0 ? -1 : this.order[found]; this.u = bu; this.v = bv; this.back = bk;
    return found >= 0;
  }
}

// ---------- one place ----------

/** Directions over a half ball, dense where the surface looks (cosine), the same for every vertex. */
const HALF = (() => { const out = new Float32Array(RAYS * 3); for (let i = 0; i < RAYS; i++) { const r = Math.sqrt((i + 0.5) / RAYS), a = i * 2.399963; out.set([r * Math.cos(a), Math.sqrt(Math.max(0, 1 - r * r)), r * Math.sin(a)], i * 3); } return out; })();
const BALL = (() => { const N = 128, out = []; for (let i = 0; i < N; i++) { const y = 1 - 2 * (i + 0.5) / N, r = Math.sqrt(1 - y * y), a = i * 2.399963; out.push([r * Math.cos(a), y, r * Math.sin(a)]); } return out; })();

/** Smooth what came from other surfaces, along neighbours that look the same way. */
function soften(parts, nor, lit, dir, bad) {
  for (const p of parts) {
    const n = p.pos.length / 3, b = p.v0, deg = new Uint16Array(n), same = (i, j) => nor[(b + i) * 3] * nor[(b + j) * 3] + nor[(b + i) * 3 + 1] * nor[(b + j) * 3 + 1] + nor[(b + i) * 3 + 2] * nor[(b + j) * 3 + 2] > 0.9 && !bad[b + i] && !bad[b + j];
    const pairs = [];
    for (let k = 0; k < p.idx.length; k += 3) for (let a = 0; a < 3; a++) { const i = p.idx[k + a], j = p.idx[k + (a + 1) % 3]; if (same(i, j)) { pairs.push(i, j); deg[i]++; deg[j]++; } }
    let cur = new Float32Array(n * 3);
    for (let i = 0; i < n * 3; i++) cur[i] = lit[b * 3 + i] - dir[b * 3 + i];
    for (let round = 0; round < 4; round++) {
      const sum = new Float32Array(n * 3);
      for (let k = 0; k < pairs.length; k += 2) { const i = pairs[k] * 3, j = pairs[k + 1] * 3; for (let a = 0; a < 3; a++) { sum[i + a] += cur[j + a]; sum[j + a] += cur[i + a]; } }
      const next = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) for (let a = 0; a < 3; a++) next[i * 3 + a] = deg[i] ? cur[i * 3 + a] * 0.35 + 0.65 * sum[i * 3 + a] / deg[i] : cur[i * 3 + a];
      cur = next;
    }
    for (let i = 0; i < n * 3; i++) lit[b * 3 + i] = Math.max(0, dir[b * 3 + i] + cur[i]);
  }
}

async function bakePlace(id, job = null) {
  const P = PLACES[id], B = dressed(id, P), t0 = Date.now();
  const parts = [...B.parts.values()].filter((p) => p.pos.length);
  let nv = 0, nt = 0;
  for (const p of parts) { p.v0 = nv; p.t0 = nt; nv += p.pos.length / 3; if (!p.label) nt += p.idx.length / 3; }
  const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), alb = new Float32Array(nv * 3), glow = new Uint8Array(nv), tri = new Float32Array(nt * 9), idx = new Uint32Array(nt * 3);
  for (const p of parts) {
    pos.set(p.pos, p.v0 * 3); nor.set(p.nor, p.v0 * 3);
    for (let i = 0; i < p.pos.length / 3; i++) { const metal = p.par[i * 4 + 1] / 255; for (let a = 0; a < 3; a++) alb[(p.v0 + i) * 3 + a] = Math.min(0.85, (p.col[i * 4 + a] / 255) ** 2 * (1 - 0.35 * metal)); glow[p.v0 + i] = p.par[i * 4 + 2] > 4 ? 1 : 0; }
    if (p.label) continue;
    p.idx.forEach((v, k) => { idx[p.t0 * 3 + k] = p.v0 + v; });
  }
  for (let k = 0; k < nt * 3; k++) for (let a = 0; a < 3; a++) tri[k * 3 + a] = pos[idx[k] * 3 + a];
  const tree = new Tree(tri);
  // Where a vertex takes its light from: a little inside its faces, so that a wall behind it does not shade it.
  const from = new Float32Array(nv * 3), cnt = new Uint16Array(nv);
  const pull = (list, base) => {
    for (let k = 0; k < list.length; k += 3) {
      const v = [base + list[k], base + list[k + 1], base + list[k + 2]], c = [0, 1, 2].map((a) => (pos[v[0] * 3 + a] + pos[v[1] * 3 + a] + pos[v[2] * 3 + a]) / 3);
      for (const q of v) {
        const d = c.map((x, a) => x - pos[q * 3 + a]), l = Math.hypot(...d) || 1, m = Math.min(l * 0.3, 0.09) / l;
        for (let a = 0; a < 3; a++) from[q * 3 + a] += d[a] * m;
        cnt[q]++;
      }
    }
  };
  for (const p of parts) pull(p.idx, p.v0);
  for (let i = 0; i < nv; i++) for (let a = 0; a < 3; a++) from[i * 3 + a] = pos[i * 3 + a] + from[i * 3 + a] / Math.max(1, cnt[i]) + nor[i * 3 + a] * 0.008;

  // ----- straight from the lamps
  const E = B.emitters.map((e) => {
    if (!e.n) return e;
    const lu = Math.hypot(...e.u), lw = Math.hypot(...e.w), area = 4 * lu * lw;
    return {...e, area, lu, lw, top: Math.max(...e.L) * area / Math.PI};
  });
  const out3 = [0, 0, 0];
  /** Irradiance over pi at a point; n null: from all sides, its direction gathered in `way`. */
  const direct = (x, y, z, nx, ny, nz, way) => {
    let r = 0, g = 0, b = 0;
    for (const e of E) {
      const dx = e.p[0] - x, dy = e.p[1] - y, dz = e.p[2] - z, d2 = dx * dx + dy * dy + dz * dz;
      if (!e.n) {
        const d = Math.sqrt(d2) || 1e-4, c = way ? 0.5 : (nx * dx + ny * dy + nz * dz) / d;
        if (c <= 0) continue;
        let k = c / Math.max(d2, 0.09) / Math.PI;
        if (Math.max(...e.I) * k < 0.0006) continue;
        if (e.dir) { const q = -(e.dir[0] * dx + e.dir[1] * dy + e.dir[2] * dz) / d, s = (q - e.cos) / Math.max(0.05, 0.5 * (1 - e.cos)); if (s <= 0) continue; const m = Math.min(1, s); k *= m * m * (3 - 2 * m); }
        if (d > e.r * 1.2 && tree.cast(x, y, z, dx / d, dy / d, dz / d, d - e.r * 1.1, true)) continue;
        r += e.I[0] * k; g += e.I[1] * k; b += e.I[2] * k;
        if (way) { const w = k * (e.I[0] + e.I[1] + e.I[2]); way[0] += dx / d * w; way[1] += dy / d * w; way[2] += dz / d * w; }
        continue;
      }
      // Behind the lamp's face, or behind this one's back.
      const rad = e.lu + e.lw;
      if (-(e.n[0] * dx + e.n[1] * dy + e.n[2] * dz) <= 0) continue;
      if (!way && nx * dx + ny * dy + nz * dz < -rad) continue;
      if (e.top / Math.max(d2, 0.05) < 0.0008) continue;
      // More points along a long lamp that is close: one for every half of the way to it.
      const pu = Math.max(-1, Math.min(1, -(dx * e.u[0] + dy * e.u[1] + dz * e.u[2]) / (e.lu * e.lu))), pw = Math.max(-1, Math.min(1, -(dx * e.w[0] + dy * e.w[1] + dz * e.w[2]) / (e.lw * e.lw)));
      const gap = Math.max(0.12, Math.hypot(dx + e.u[0] * pu + e.w[0] * pw, dy + e.u[1] * pu + e.w[1] * pw, dz + e.u[2] * pu + e.w[2] * pw));
      const su = Math.max(e.lu > 0.15 ? 2 : 1, Math.min(48, Math.ceil(2 * e.lu / (gap * 0.55)))), sw = Math.max(e.lw > 0.15 ? 2 : 1, Math.min(48, Math.ceil(2 * e.lw / (gap * 0.55)))), a = e.area / (su * sw) / Math.PI;
      let sum = 0;
      for (let i = 0; i < su; i++) for (let j = 0; j < sw; j++) {
        const u = ((i + 0.5) / su) * 2 - 1, w = ((j + 0.5) / sw) * 2 - 1;
        const qx = dx + e.u[0] * u + e.w[0] * w, qy = dy + e.u[1] * u + e.w[1] * w, qz = dz + e.u[2] * u + e.w[2] * w, q2 = Math.max(qx * qx + qy * qy + qz * qz, 1e-6), q = Math.sqrt(q2);
        const cs = way ? 0.5 : (nx * qx + ny * qy + nz * qz) / q, cl = -(e.n[0] * qx + e.n[1] * qy + e.n[2] * qz) / q;
        if (cs <= 0 || cl <= 0) continue;
        if (tree.cast(x, y, z, qx / q, qy / q, qz / q, q - 0.02, true)) continue;
        sum += cs * cl * a / Math.max(q2, 0.02);
      }
      r += e.L[0] * sum; g += e.L[1] * sum; b += e.L[2] * sum;
      if (way && sum) { const d = Math.sqrt(d2), w = sum * (e.L[0] + e.L[1] + e.L[2]); way[0] += dx / d * w; way[1] += dy / d * w; way[2] += dz / d * w; }
    }
    out3[0] = r; out3[1] = g; out3[2] = b;
  };
  const shared = (n) => new SharedArrayBuffer(n), mem = job?.mem ?? {dirL: shared(nv * 12), hitT: shared(nv * RAYS * 4), hitU: shared(nv * RAYS), hitV: shared(nv * RAYS), bad: shared(nv), wide: shared(nv)};
  const dirL = new Float32Array(mem.dirL);
  if (!job) {
    // The rays are shared out: every thread takes each n-th corner.
    await Promise.all(Array.from({length: HANDS}, (_, k) => new Promise((ok, no) => { const w = new Worker(fileURLToPath(import.meta.url), {workerData: {id, k, n: HANDS, rays: RAYS, mem}}); w.on('error', no); w.on('exit', (c) => (c ? no(new Error(`thread ${k} ended with ${c}`)) : ok())); })));
  }
  if (job) for (let i = job.k; i < nv; i += job.n) { direct(from[i * 3], from[i * 3 + 1], from[i * 3 + 2], nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2], null); dirL.set(out3, i * 3); }
  const t1 = Date.now();

  // ----- what the surfaces give each other: the rays are cast once, their hits kept
  const hitT = new Int32Array(mem.hitT), hitU = new Uint8Array(mem.hitU), hitV = new Uint8Array(mem.hitV), bad = new Uint8Array(mem.bad), wide = new Uint8Array(mem.wide);
  const SKY = B.sky ?? [0.018, 0.02, 0.025], LOW = B.low ?? [0.02, 0.019, 0.017];
  if (job) for (let i = job.k; i < nv; i += job.n) {
    const nx = nor[i * 3], ny = nor[i * 3 + 1], nz = nor[i * 3 + 2];
    let tx, ty, tz;
    if (Math.abs(ny) < 0.9) { const l = Math.hypot(nx, nz); tx = nz / l; ty = 0; tz = -nx / l; } else { const l = Math.hypot(ny, nz); tx = 0; ty = nz / l; tz = -ny / l; }
    const bx = ny * tz - nz * ty, by = nz * tx - nx * tz, bz = nx * ty - ny * tx;
    let back = 0, open = 0;
    for (let k = 0; k < RAYS; k++) {
      const a = HALF[k * 3], b = HALF[k * 3 + 1], c = HALF[k * 3 + 2], dx = tx * a + nx * b + bx * c, dy = ty * a + ny * b + by * c, dz = tz * a + nz * b + bz * c, q = i * RAYS + k;
      if (tree.cast(from[i * 3], from[i * 3 + 1], from[i * 3 + 2], dx, dy, dz, 90, false)) {
        if (tree.back) { back++; hitT[q] = -3; } else { hitT[q] = tree.i; hitU[q] = tree.u * 255; hitV[q] = tree.v * 255; open += Math.min(1, tree.t / 1.6); }
      } else { hitT[q] = dy > 0 ? -1 : -2; open++; }
    }
    if (back > RAYS * 0.4) bad[i] = 1;
    wide[i] = 255 * open / Math.max(1, RAYS - back);
  }
  if (job) return null;
  const t2 = Date.now();
  // Neighbours, to fill what lies inside other things.
  const near = Array.from({length: nv}, () => null);
  const join3 = (list, base) => { for (let k = 0; k < list.length; k += 3) for (let a = 0; a < 3; a++) { const v = base + list[k + a], w = base + list[k + (a + 1) % 3]; if (bad[v]) (near[v] ??= new Set()).add(w); if (bad[w]) (near[w] ??= new Set()).add(v); } };
  for (const p of parts) join3(p.idx, p.v0);
  const fill = (F) => {
    let left = []; for (let i = 0; i < nv; i++) if (bad[i]) left.push(i);
    const ok = bad.slice();
    while (left.length) {
      const next = [], done = [];
      for (const i of left) {
        let n = 0, r = 0, g = 0, b = 0;
        for (const j of near[i] ?? []) if (!ok[j]) { n++; r += F[j * 3]; g += F[j * 3 + 1]; b += F[j * 3 + 2]; }
        if (!n) { next.push(i); continue; }
        F[i * 3] = r / n * 0.8; F[i * 3 + 1] = g / n * 0.8; F[i * 3 + 2] = b / n * 0.8; done.push(i);
      }
      if (!done.length) { for (const i of next) { F[i * 3] = F[i * 3 + 1] = F[i * 3 + 2] = 0.02; } break; }
      for (const i of done) ok[i] = 0;
      left = next;
    }
  };
  let lit = dirL.slice();
  fill(lit);
  for (let round = 0; round < 4; round++) {
    const next = new Float32Array(nv * 3);
    for (let i = 0; i < nv; i++) {
      let r = 0, g = 0, b = 0, n = 0;
      for (let k = 0; k < RAYS; k++) {
        const q = i * RAYS + k, t = hitT[q];
        if (t === -3) continue;
        n++;
        if (t === -1) { r += SKY[0]; g += SKY[1]; b += SKY[2]; continue; }
        if (t === -2) { r += LOW[0]; g += LOW[1]; b += LOW[2]; continue; }
        const v0 = idx[t * 3], v1 = idx[t * 3 + 1], v2 = idx[t * 3 + 2], u = hitU[q] / 255, v = hitV[q] / 255, w = 1 - u - v;
        if (glow[v0]) continue; // the lamps' own light is counted already
        r += (lit[v0 * 3] * w + lit[v1 * 3] * u + lit[v2 * 3] * v) * alb[v0 * 3];
        g += (lit[v0 * 3 + 1] * w + lit[v1 * 3 + 1] * u + lit[v2 * 3 + 1] * v) * alb[v0 * 3 + 1];
        b += (lit[v0 * 3 + 2] * w + lit[v1 * 3 + 2] * u + lit[v2 * 3 + 2] * v) * alb[v0 * 3 + 2];
      }
      n = Math.max(1, n);
      next[i * 3] = dirL[i * 3] + r / n; next[i * 3 + 1] = dirL[i * 3 + 1] + g / n; next[i * 3 + 2] = dirL[i * 3 + 2] + b / n;
    }
    fill(next);
    lit = next;
  }
  // The light from walls is soft: what is left of the few rays' noise is smoothed out along the faces.
  soften(parts, nor, lit, dirL, bad);
  // A room's own soft light, less in its corners and under its things.
  const roomAt = (x, y, z, e) => { let best = null, d = 1e9; for (const f of B.fills) { const q = Math.max(f.min[0] - x, x - f.max[0], f.min[1] - y, y - f.max[1], f.min[2] - z, z - f.max[2]); if (q < e && q < d) { d = q; best = f; } } return best; };
  for (let i = 0; i < nv; i++) { const f = roomAt(from[i * 3], from[i * 3 + 1], from[i * 3 + 2], 0.16); if (!f) continue; const k = 0.15 + 0.85 * wide[i] / 255; for (let a = 0; a < 3; a++) lit[i * 3 + a] += f.c[a] * k; }
  // ----- the light people stand in
  const probes = B.probes.map(({id: pid, p, sun}) => {
    const way = [0, 0, 0];
    direct(p[0], p[1], p[2], 0, 1, 0, way);
    const c = out3.slice(), own = roomAt(p[0], p[1], p[2], 0.3);
    if (own) for (let a = 0; a < 3; a++) c[a] += own.c[a] * 0.9;
    for (const d of BALL) {
      if (!tree.cast(p[0], p[1], p[2], d[0], d[1], d[2], 90, false)) { const s = d[1] > 0 ? SKY : LOW; for (let a = 0; a < 3; a++) c[a] += s[a] / BALL.length; continue; }
      if (tree.back) continue;
      const t = tree.i, u = tree.u, v = tree.v, w = 1 - u - v, k = [0, 1, 2].map((a) => (lit[idx[t * 3] * 3 + a] * w + lit[idx[t * 3 + 1] * 3 + a] * u + lit[idx[t * 3 + 2] * 3 + a] * v) * alb[idx[t * 3] * 3 + a] / BALL.length);
      const s = (k[0] + k[1] + k[2]) * 0.5;
      for (let a = 0; a < 3; a++) { c[a] += k[a]; way[a] += d[a] * s; }
    }
    return [pid, ...p, ...c, ...way, sun ? 1 : 0].map((v) => (typeof v === 'number' ? +v.toFixed(4) : v));
  });
  const res = {};
  for (const p of parts) {
    if (p.ghost) continue; // it only shades the rest
    const n = p.pos.length / 3, by = new Uint8Array(n * 3);
    for (let i = 0; i < n * 3; i++) by[i] = Math.max(0, Math.min(255, Math.round(Math.sqrt(lit[p.v0 * 3 + i] / RANGE) * 255)));
    res[p.name] = {hash: hashOf(p), bytes: by};
  }
  let nb = 0; for (let i = 0; i < nv; i++) nb += bad[i];
  console.log(`${id}: ${nv} corners, ${nt} triangles, ${E.length} lamps; rays ${((t1 - t0) / 1000).toFixed(1)} s, rounds ${((Date.now() - t2) / 1000).toFixed(1)} s; ${nb} corners inside things`);
  return {parts: res, probes};
}

if (!isMainThread) { await bakePlace(workerData.id, workerData); parentPort.close(); }

// ---------- the file ----------

if (isMainThread) {
const was = existsSync(HEAD) ? JSON.parse(readFileSync(HEAD, 'utf8')) : {places: {}}, bytes = existsSync(BIN) ? readFileSync(BIN) : Buffer.alloc(0);
if (arg('check', false)) {
  let bad = 0;
  for (const id of Object.keys(LOOKS)) for (const p of dressed(id, PLACES[id]).parts.values()) if (p.pos.length && !p.ghost && was.places[id]?.parts[p.name]?.[0] !== hashOf(p)) { console.log(`${id}: the light of «${p.name}» is out of date`); bad++; }
  console.log(bad ? 'run node apps/mvp/tools/bake-looks.mjs' : 'the light of the places is up to date');
  process.exit(bad ? 1 : 0);
}
const head = {range: RANGE, places: {}}, chunks = [];
let at = 0;
const put = (b) => { const o = at; chunks.push(Buffer.from(b)); at += b.length; return o; };
for (const id of Object.keys(LOOKS)) {
  if (only && !only.includes(id)) {
    const w = was.places[id];
    if (!w) continue;
    head.places[id] = {parts: Object.fromEntries(Object.entries(w.parts).map(([n, [h, o, c]]) => [n, [h, put(bytes.subarray(o, o + c * 3)), c]])), probes: w.probes};
    continue;
  }
  const r = await bakePlace(id);
  head.places[id] = {parts: Object.fromEntries(Object.entries(r.parts).map(([n, {hash, bytes: b}]) => [n, [hash, put(b), b.length / 3]])), probes: r.probes};
}
writeFileSync(BIN, Buffer.concat(chunks));
writeFileSync(HEAD, JSON.stringify(head));
console.log(`${BIN}: ${(at / 1024).toFixed(0)} KB`);
}
