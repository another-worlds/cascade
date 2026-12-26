// The district's roads on the page. The ground itself is graded in the core
// (region/roads.rs), so nothing lies on it here: the slab, its lines, the
// dust that drifts over its edges and the ruts of a track are painted by the
// moon's own shader from the exact lines of the roads. That keeps them glued
// to the ground at every distance, with no mesh that could sink or flicker.
//
// The shader reads two small textures: the pieces of the roads (two texels
// each) and a grid of 16 m cells that names the pieces near a cell. Metres on
// the ground come from the eyes' place in the district (f64 here) plus the
// fragment's offset from the eyes, so a line is sharp under the wheels.
//
// The slabs of the nodes' yards (`paved`, `lanes` of a place) are painted the
// same way, and the lamps of vehicles and ships light the ground here.
//
// Beside the paint: reflector posts and signs at the ways out of the nodes,
// and `nearest`, `ahead` for the dashboards.
import * as THREE from 'three';
import {sub, dot, dist, D2R} from '../game/math.mjs';
import {MOON_C} from '../game/frames.mjs';
import {slimTexture} from './slim.mjs';

const CELL = 16;
/** Paint reaches this far outside a slab's edge, metres. */
const REACH = 4;
const ROW = 256;
const CLASS = {main: 2, side: 1, track: 0};
const FONT = 'Inter, "Segoe UI", Roboto, "DejaVu Sans", Arial, sans-serif';

const PARS = /* glsl */`
uniform highp sampler2D uRdSeg;   // two texels a piece: x0 z0 x1 z1 · half width, metres along at its start, class, marking
uniform highp sampler2D uRdGrid;  // two texels a cell: up to eight pieces (number + 1)
uniform vec4 uRdBox;              // the grid's corner x, z, 1 / cell, on
uniform vec2 uRdN;                // cells along x and z
uniform mat3 uRdM;                // system axes to the district's (rows x, y, z)
uniform vec3 uRdC;                // the eyes from the moon's centre along those axes
uniform float uRdR0;
uniform highp sampler2D uRdYard;  // two texels a rectangle: centre, cos, sin of its place · half sizes, centre in the place's metres
uniform highp sampler2D uRdYGrid; // two texels a cell: up to eight rectangles (number + 1)
uniform vec4 uRdLp[2];            // lamps: where (from the eyes), reach
uniform vec4 uRdLd[2];            // where they shine, cosine of the cone
uniform vec4 uRdLc[2];            // colour × strength, cosine of the full beam
float rdBest = 1e9;
float rdHash(vec2 q) { return fract(sin(dot(q, vec2(12.9898, 78.233))) * 43758.5453); }
vec3 rdLamps(vec3 v, vec3 N) {
  vec3 sum = vec3(0.0);
  for (int i = 0; i < 2; i++) {
    if (uRdLc[i].r + uRdLc[i].g + uRdLc[i].b <= 0.0) continue;
    vec3 l = uRdLp[i].xyz - v;
    float d = length(l);
    if (d > uRdLp[i].w) continue;
    l /= d;
    float a = smoothstep(uRdLd[i].w, uRdLc[i].w, dot(-l, uRdLd[i].xyz)), q = d / uRdLp[i].w;
    q = 1.0 - q * q * q * q;
    sum += uRdLc[i].rgb * a * max(dot(N, l), 0.0) * q * q / max(d * d, 0.01);
  }
  return sum;
}
float rdBox(float x, float half_, float f) { f = max(f, 1e-4); return clamp((half_ + 0.5 * f - abs(x)) / f, 0.0, 1.0) * min(1.0, 2.0 * half_ / f); }
void roadPaint(vec3 v, vec3 flatN, inout vec3 alb, inout vec3 N, vec2 p, vec2 px, vec2 py) {
  if (uRdBox.w < 0.5) return;
  float foot = max(length(px), length(py));
  if (foot > 60.0) return;
  vec2 c = floor((p - uRdBox.xy) * uRdBox.z);
  if (c.x < 0.0 || c.y < 0.0 || c.x >= uRdN.x || c.y >= uRdN.y) return;
  float best = 1e9, along = 0.0, lat = 0.0, d0 = 0.0;
  vec4 B = vec4(0.0);
  vec2 nrm = vec2(1.0, 0.0), way = vec2(0.0, 1.0);
  for (int k = 0; k < 2; k++) {
    vec4 ids = texelFetch(uRdGrid, ivec2(int(c.x) * 2 + k, int(c.y)), 0);
    for (int j = 0; j < 4; j++) {
      if (ids[j] < 0.5) break;
      int i = (int(ids[j]) - 1) * 2;
      vec4 a = texelFetch(uRdSeg, ivec2(i % ${ROW}, i / ${ROW}), 0);
      vec4 b = texelFetch(uRdSeg, ivec2(i % ${ROW} + 1, i / ${ROW}), 0);
      vec2 e = a.zw - a.xy, q = p - a.xy;
      float l = length(e), t = clamp(dot(q, e) / (l * l), 0.0, 1.0);
      vec2 r = q - e * t;
      float d = length(r), sd = d - b.x;
      if (sd < best) {
        best = sd; B = b; d0 = d; along = b.y + t * l;
        way = e / l; nrm = d > 1e-4 ? r / d : vec2(-way.y, way.x);
        lat = -way.y * q.x + way.x * q.y;
      }
    }
    if (ids.w < 0.5) break;
  }
  rdBest = best;
  if (best > ${REACH.toFixed(1)}) return;
  float fd = abs(dot(nrm, px)) + abs(dot(nrm, py));
  float fs = abs(dot(way, px)) + abs(dot(way, py));
  float n1 = aNoise(vec3(p / 2.7, 0.3)), n2 = aNoise(vec3(p / 19.0, 0.7)), n3 = aNoise(vec3(p / 0.45, 0.1));
  float cover = clamp(0.5 - best / max(fd, 1e-3), 0.0, 1.0) * (1.0 - smoothstep(9.0, 30.0, fd));
  // A levelled shoulder of raked dust beside the slab.
  float shoulder = (1.0 - smoothstep(0.6, 2.6, best)) * (1.0 - smoothstep(6.0, 20.0, fd));
  vec3 ground = alb;
  if (B.z < 0.5) {
    // A track: two ruts pressed into the dust, nothing laid.
    float rut = max(rdBox(abs(lat) - 1.05, 0.26, max(fd, 0.18)), 0.0) * (1.0 - smoothstep(3.0, 9.0, fd));
    alb = mix(alb, alb * (0.62 + 0.12 * n3), rut);
    alb = mix(alb, alb * 1.12, shoulder * 0.5 * (1.0 - rut));
    N = normalize(mix(N, flatN, shoulder * 0.75));
    return;
  }
  bool main_ = B.z > 1.5;
  alb = mix(alb, ground * 1.16, shoulder * (1.0 - cover));
  N = normalize(mix(N, flatN, shoulder * 0.7));
  // The slab: sintered regolith, darker and even; the lanes polished by wheels.
  float w = B.x * 2.0;
  vec3 slab = main_ ? vec3(0.050, 0.052, 0.056) : vec3(0.062, 0.062, 0.063);
  float lane = abs(abs(lat) - w * 0.25);
  slab *= 1.0 - 0.20 * exp(-pow((lane - 0.95) / 0.33, 2.0));
  slab *= 0.93 + 0.14 * n1;
  float joint = rdBox(fract(along / 6.0) * 6.0 - 3.0, 0.02, fs);
  slab *= 1.0 - 0.45 * joint;
  // Lines: white edges, amber dashes in the middle (not where ways meet).
  float mark = B.w;
  float edge = rdBox(best + 0.42, 0.075, fd);
  if (!main_) edge *= mix(0.33, rdBox(fract(along / 6.0) * 6.0 - 3.0, 1.0, max(fs, 0.05)), 1.0 - smoothstep(1.5, 4.0, fs));
  vec3 paint = mix(slab, vec3(0.50, 0.51, 0.50), edge * (0.62 + 0.25 * n1));
  if (main_) {
    float dash = mix(0.34, rdBox(fract(along / 9.0) * 9.0 - 4.5, 1.55, max(fs, 0.05)), 1.0 - smoothstep(2.0, 5.0, fs));
    paint = mix(paint, vec3(0.62, 0.30, 0.035), rdBox(lat, 0.075, fd) * dash * mark * 0.9);
  }
  // Dust: over the edges and in thin drifts across the way.
  float drift = smoothstep(-1.5, 0.25, best + (n1 - 0.5) * 1.8) * 0.85;
  drift = max(drift, smoothstep(0.60, 0.82, n2) * (main_ ? 0.42 : 0.62) * (0.6 + 0.4 * n1));
  paint = mix(paint, ground * 1.05, clamp(drift, 0.0, 1.0));
  alb = mix(alb, paint, cover);
  N = normalize(mix(N, flatN, cover * (1.0 - 0.6 * drift)));
}
/** The slab of a yard: the union of its rectangles, laid over the roads that come in. */
void yardPaint(vec3 flatN, inout vec3 alb, inout vec3 N, vec2 p, vec2 px, vec2 py) {
  if (uRdBox.w < 0.5) return;
  float foot = max(length(px), length(py));
  if (foot > 60.0) return;
  vec2 c = floor((p - uRdBox.xy) * uRdBox.z);
  if (c.x < 0.0 || c.y < 0.0 || c.x >= uRdN.x || c.y >= uRdN.y) return;
  vec4 ids = texelFetch(uRdYGrid, ivec2(int(c.x) * 2, int(c.y)), 0);
  if (ids.x < 0.5) return;
  vec4 more = ids.w < 0.5 ? vec4(0.0) : texelFetch(uRdYGrid, ivec2(int(c.x) * 2 + 1, int(c.y)), 0);
  float yd = 1e9;
  vec2 at = vec2(0.0), side = vec2(1.0, 0.0);
  for (int j = 0; j < 8; j++) {
    float id = j < 4 ? ids[j] : more[j - 4];
    if (id < 0.5) break;
    int i = (int(id) - 1) * 2;
    vec4 a = texelFetch(uRdYard, ivec2(i, 0), 0), b = texelFetch(uRdYard, ivec2(i + 1, 0), 0);
    vec2 q = p - a.xy, l = vec2(q.x * a.z - q.y * a.w, q.x * a.w + q.y * a.z), e = abs(l) - b.xy;
    float d = length(max(e, 0.0)) + min(max(e.x, e.y), 0.0);
    if (d < yd) { yd = d; side = e.x > e.y ? vec2(a.z, -a.w) : vec2(a.w, a.z); }
    at = l + b.zw;
  }
  if (yd > ${REACH.toFixed(1)}) return;
  float fd = max(abs(dot(side, px)) + abs(dot(side, py)), 1e-3);
  float cover = clamp(0.5 - yd / fd, 0.0, 1.0) * (1.0 - smoothstep(9.0, 30.0, fd));
  float shoulder = (1.0 - smoothstep(0.4, 2.4, yd)) * (1.0 - smoothstep(6.0, 20.0, fd)) * smoothstep(-0.2, 0.6, rdBest);
  vec3 ground = alb;
  alb = mix(alb, ground * 1.14, shoulder * (1.0 - cover));
  N = normalize(mix(N, flatN, shoulder * 0.7));
  if (cover <= 0.0) return;
  float n1 = aNoise(vec3(p / 2.3, 1.3)), n2 = aNoise(vec3(p / 23.0, 1.7));
  // Plates of 6 m, each of its own cast; the joints between them.
  vec2 cell = floor(at / 6.0), in_ = fract(at / 6.0) * 6.0 - 3.0;
  float near = 1.0 - smoothstep(1.5, 5.0, foot);
  vec3 slab = vec3(0.069, 0.070, 0.073) * (1.0 + (rdHash(cell) - 0.5) * 0.16 * near) * (0.94 + 0.12 * n1);
  vec2 fj = vec2(abs(dot(vec2(1.0, 0.0), px)) + abs(py.x), abs(px.y) + abs(py.y));
  float joint = max(rdBox(3.0 - abs(in_.x), 0.018, max(fj.x, fj.y)), rdBox(3.0 - abs(in_.y), 0.018, max(fj.x, fj.y)));
  slab *= 1.0 - 0.5 * joint * near;
  // A light edge where the slab ends; none where a road goes on.
  float edge = rdBox(yd + 0.45, 0.07, fd) * smoothstep(0.1, 0.7, rdBest);
  vec3 paint = mix(slab, vec3(0.46, 0.47, 0.46), edge * 0.7);
  // Thin drifts in a colour of their own: under the slab may lie dust here and a road that comes in there.
  paint = mix(paint, vec3(0.112, 0.109, 0.104), smoothstep(0.66, 0.88, n2) * 0.34 * (0.5 + 0.5 * n1));
  float drift = smoothstep(-1.4, 0.3, yd + (n1 - 0.5) * 1.6) * 0.85 * smoothstep(-0.6, 0.8, rdBest);
  paint = mix(paint, ground * 1.05, clamp(drift, 0.0, 1.0));
  alb = mix(alb, paint, cover);
  N = normalize(mix(N, flatN, cover * (1.0 - 0.6 * drift)));
}
`;
const CALL = /* glsl */`
  if (uOwnAir < 0.5) { roadPaint(vView, normalize(vN), alb, N, rdP, rdX, rdY); yardPaint(normalize(vN), alb, N, rdP, rdX, rdY); }
`;
const LAMP = /* glsl */`
  if (uOwnAir < 0.5) col += alb * rdLamps(vView, N) / PI;
`;
const HEAD = /* glsl */`
  vec3 rdL = uRdC + uRdM * vView;
  vec2 rdP = uRdR0 * rdL.xz / rdL.y;
  vec2 rdX = dFdx(rdP), rdY = dFdy(rdP);
`;

export function createRoads(R) {
  const {view, geo, g} = R;
  const roads = R.data.roads ?? [];
  const F = geo.frame;
  const self = {ok: false, roads};

  // ---- the pieces and the grid
  // A road's own line, thinned where it is straight (within 3 cm).
  function thin(pts) {
    const out = [0];
    let i = 0;
    while (i < pts.length - 1) {
      let j = i + 1;
      while (j + 1 < pts.length && j - i < 10) {
        const a = pts[i], b = pts[j + 1], dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz) || 1;
        let ok = true;
        for (let k = i + 1; k <= j && ok; k++) if (Math.abs((pts[k][0] - a[0]) * dz - (pts[k][1] - a[1]) * dx) / L > 0.03) ok = false;
        if (!ok) break;
        j++;
      }
      out.push(j); i = j;
    }
    return out;
  }
  const lens = roads.map((r) => { const s = [0]; for (let i = 1; i < r.pts.length; i++) s.push(s[i - 1] + Math.hypot(r.pts[i][0] - r.pts[i - 1][0], r.pts[i][1] - r.pts[i - 1][1])); return s; });
  const segs = [];
  roads.forEach((r, ri) => {
    const s = lens[ri], total = s[s.length - 1], keep = thin(r.pts);
    for (let k = 1; k < keep.length; k++) {
      const a = keep[k - 1], b = keep[k], mid = (s[a] + s[b]) / 2;
      const end = Math.min(mid, total - mid);
      segs.push([r.pts[a][0], r.pts[a][1], r.pts[b][0], r.pts[b][1], r.width / 2, s[a], CLASS[r.class] ?? 1, end > 16 ? 1 : 0]);
    }
  });
  const yards = []; // {c, cos, sin, h, m}: centre, axes in the district, half sizes, centre in the place
  for (const [id, P] of Object.entries(R.places)) {
    if (!P?.paved?.length && !P?.lanes?.length) continue;
    const f = g.frames[id] ?? null, to = (x, z) => geo.xz(f.toSys([x, 0, z]));
    if (!f) continue;
    for (const l of P.lanes ?? []) {
      let at = 0;
      for (let k = 1; k < l.pts.length; k++) { const a = to(...l.pts[k - 1]), b = to(...l.pts[k]); segs.push([...a, ...b, l.w / 2, at, 1, 0]); at += Math.hypot(b[0] - a[0], b[1] - a[1]); }
    }
    const rects = (P.paved ?? []).map((r) => r.slice());
    // Two that touch get a bridge over the seam, or the edge would be painted along it.
    const bridges = [];
    rects.forEach((a, i) => rects.forEach((b, j) => {
      if (j <= i) return;
      const x0 = Math.max(a[0], b[0]), x1 = Math.min(a[2], b[2]), z0 = Math.max(a[1], b[1]), z1 = Math.min(a[3], b[3]), t = 2.5;
      if (x1 - x0 > 0.5 && Math.abs(z1 - z0) < 0.6) bridges.push([x0, Math.min(z0, z1) - t, x1, Math.max(z0, z1) + t]);
      if (z1 - z0 > 0.5 && Math.abs(x1 - x0) < 0.6) bridges.push([Math.min(x0, x1) - t, z0, Math.max(x0, x1) + t, z1]);
    }));
    for (const r of [...rects, ...bridges]) {
      const m = [(r[0] + r[2]) / 2, (r[1] + r[3]) / 2], c = to(...m), e = to(m[0] + 1, m[1]);
      yards.push({c, cos: e[0] - c[0], sin: -(e[1] - c[1]), h: [(r[2] - r[0]) / 2, (r[3] - r[1]) / 2], m});
    }
  }
  let min = [Infinity, Infinity], max = [-Infinity, -Infinity];
  for (const y of yards) { const r = Math.hypot(...y.h); min = [Math.min(min[0], y.c[0] - r), Math.min(min[1], y.c[1] - r)]; max = [Math.max(max[0], y.c[0] + r), Math.max(max[1], y.c[1] + r)]; }
  for (const q of segs) for (const [x, z] of [[q[0], q[1]], [q[2], q[3]]]) { min = [Math.min(min[0], x), Math.min(min[1], z)]; max = [Math.max(max[0], x), Math.max(max[1], z)]; }
  min = min.map((v) => Math.floor(v / CELL) * CELL - CELL); max = max.map((v) => Math.ceil(v / CELL) * CELL + CELL);
  const nx = Math.round((max[0] - min[0]) / CELL), nz = Math.round((max[1] - min[1]) / CELL);
  const cells = new Map();
  segs.forEach((q, i) => {
    const m = q[4] + REACH, x0 = Math.min(q[0], q[2]) - m, x1 = Math.max(q[0], q[2]) + m, z0 = Math.min(q[1], q[3]) - m, z1 = Math.max(q[1], q[3]) + m;
    const dx = q[2] - q[0], dz = q[3] - q[1], L2 = dx * dx + dz * dz;
    for (let cz = Math.floor((z0 - min[1]) / CELL); cz <= Math.floor((z1 - min[1]) / CELL); cz++) {
      for (let cx = Math.floor((x0 - min[0]) / CELL); cx <= Math.floor((x1 - min[0]) / CELL); cx++) {
        const mx = min[0] + (cx + 0.5) * CELL, mz = min[1] + (cz + 0.5) * CELL;
        const t = Math.max(0, Math.min(1, ((mx - q[0]) * dx + (mz - q[1]) * dz) / L2));
        const d = Math.hypot(mx - q[0] - dx * t, mz - q[1] - dz * t);
        if (d > m + CELL * 0.708) continue;
        const key = cz * nx + cx;
        if (!cells.has(key)) cells.set(key, []);
        cells.get(key).push([d - q[4], i]);
      }
    }
  });
  let crowded = 0;
  const grid = new Float32Array(nx * 2 * nz * 4);
  for (const [key, list] of cells) {
    list.sort((a, b) => a[0] - b[0]);
    if (list.length > 8) crowded++;
    const cz = Math.floor(key / nx), cx = key % nx;
    for (let j = 0; j < Math.min(8, list.length); j++) grid[(cz * nx * 2 + cx * 2) * 4 + j] = list[j][1] + 1;
  }
  const yGrid = new Float32Array(nx * 2 * nz * 4), yData = new Float32Array(Math.max(1, yards.length) * 8);
  let full = 0;
  yards.forEach((y, i) => {
    yData.set([...y.c, y.cos, y.sin, ...y.h, ...y.m], i * 8);
    const r = Math.hypot(...y.h) + REACH;
    for (let cz = Math.floor((y.c[1] - r - min[1]) / CELL); cz <= Math.floor((y.c[1] + r - min[1]) / CELL); cz++) for (let cx = Math.floor((y.c[0] - r - min[0]) / CELL); cx <= Math.floor((y.c[0] + r - min[0]) / CELL); cx++) {
      if (cx < 0 || cz < 0 || cx >= nx || cz >= nz) continue;
      const qx = min[0] + (cx + 0.5) * CELL - y.c[0], qz = min[1] + (cz + 0.5) * CELL - y.c[1];
      const ex = Math.abs(qx * y.cos - qz * y.sin) - y.h[0], ez = Math.abs(qx * y.sin + qz * y.cos) - y.h[1];
      if (Math.hypot(Math.max(ex, 0), Math.max(ez, 0)) > REACH + CELL * 0.708) continue;
      const o = (cz * nx * 2 + cx * 2) * 4; let j = 0; while (j < 8 && yGrid[o + j]) j++;
      if (j < 8) yGrid[o + j] = i + 1; else full++;
    }
  });
  const rows = Math.ceil((segs.length * 2) / ROW);
  const segD = new Float32Array(ROW * rows * 4);
  segs.forEach((q, i) => segD.set(q, i * 8));
  const tex = (data, w, h) => {
    const t = new THREE.DataTexture(data, w, h, THREE.RGBAFormat, THREE.FloatType);
    t.minFilter = t.magFilter = THREE.NearestFilter; t.generateMipmaps = false; t.needsUpdate = true;
    return t;
  };
  self.stats = {pieces: segs.length, cells: [nx, nz], crowded, yards: yards.length, full, km: +(lens.reduce((a, s) => a + s[s.length - 1], 0) / 1000).toFixed(1)};

  // ---- the moon's shader
  const U = {
    uRdSeg: {value: tex(segD, ROW, rows)}, uRdGrid: {value: tex(grid, nx * 2, nz)},
    uRdBox: {value: new THREE.Vector4(min[0], min[1], 1 / CELL, segs.length ? 1 : 0)}, uRdN: {value: new THREE.Vector2(nx, nz)},
    uRdM: {value: new THREE.Matrix3().set(...F.x, ...F.y, ...F.z)}, uRdC: {value: new THREE.Vector3()}, uRdR0: {value: geo.r0},
    uRdYard: {value: tex(yData, Math.max(1, yards.length) * 2, 1)}, uRdYGrid: {value: tex(yGrid, nx * 2, nz)},
    uRdLp: {value: [0, 1].map(() => new THREE.Vector4())}, uRdLd: {value: [0, 1].map(() => new THREE.Vector4(0, -1, 0, 1))}, uRdLc: {value: [0, 1].map(() => new THREE.Vector4())},
  };
  {
    const m = view.moon.material, at = '  // Grazing views (the limb, the far horizon)', main = 'void main() {', dist0 = '  float dist = length(vView);', end = '  col = (col * lidH.a + lidH.rgb) * apTr + apIn;';
    const fs = m.fragmentShader;
    if (fs.includes(at) && fs.includes(main) && fs.includes(dist0) && fs.includes(end)) {
      Object.assign(m.uniforms, U);
      m.fragmentShader = fs.replace(main, () => `${PARS}\n${main}`).replace(dist0, () => `${dist0}\n${HEAD}`).replace(at, () => `${CALL}\n${at}`).replace(end, () => `${LAMP}\n${end}`);
      m.needsUpdate = true;
      self.ok = true;
    } else console.error('roads: the terrain shader has changed, the roads are not painted');
  }

  // The scene's last two spots (game/lights.mjs; the first ones are shaded lamps of rooms) shine on the ground too: head lamps, the landing light.
  let spots = null;
  const Dv = new THREE.Vector3();
  function lamps() {
    spots ??= view.scene.children.filter((o) => o.name === 'pool-spot').slice(-2);
    spots.forEach((l, i) => {
      const on = l.intensity > 0 && l.position.length() < 400;
      Dv.copy(l.target.position).sub(l.position).normalize();
      U.uRdLp.value[i].set(l.position.x, l.position.y, l.position.z, l.distance || 1e4);
      U.uRdLd.value[i].set(Dv.x, Dv.y, Dv.z, Math.cos(l.angle));
      U.uRdLc.value[i].set(...(on ? [l.color.r * l.intensity, l.color.g * l.intensity, l.color.b * l.intensity] : [0, 0, 0]), Math.cos(l.angle * (1 - l.penumbra)));
    });
  }

  // ---- posts and signs: groups that hang on their own point of the ground
  const stands = []; // {origin (system), group, r}
  const tq = (q) => new THREE.Quaternion(q[1], q[2], q[3], q[0]);
  {
    const post = new THREE.CylinderGeometry(0.045, 0.06, 1.05, 8); post.translate(0, 0.525, 0);
    const cap = new THREE.BoxGeometry(0.12, 0.13, 0.035); cap.translate(0, 0.93, 0.045);
    const white = new THREE.MeshStandardMaterial({color: 0xd4d9dc, roughness: 0.6, metalness: 0});
    const amber = new THREE.MeshStandardMaterial({color: 0xe8752a, emissive: 0xff8a30, emissiveIntensity: 0.9, roughness: 0.4});
    const M = new THREE.Matrix4(), P = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
    roads.forEach((r, ri) => {
      if (r.class === 'track') return;
      const s = lens[ri], total = s[s.length - 1], gap = r.class === 'main' ? 40 : 64;
      // One group for 480 m of road.
      for (let from = 24; from < total - 24; from += 480) {
        const to = Math.min(total - 24, from + 480), list = [];
        const mid = pointAt(ri, (from + to) / 2), origin = geo.point(mid.x, mid.z);
        for (let d = from; d < to; d += gap) {
          const p = pointAt(ri, d);
          for (const side of [-1, 1]) {
            const off = r.width / 2 + 0.85, x = p.x + Math.cos(p.yaw) * off * side, z = p.z - Math.sin(p.yaw) * off * side;
            if (Math.min(...roads.map((_, j) => (j === ri ? 99 : offRoad(j, x, z)))) < 1.2) continue;
            list.push([sub(geo.point(x, z), origin), geo.level(x, z, p.yaw + (side < 0 ? 0 : Math.PI))]);
          }
        }
        if (!list.length) continue;
        const group = new THREE.Group(); group.name = 'road-posts';
        for (const [geom, mat] of [[post, white], [cap, amber]]) {
          const im = new THREE.InstancedMesh(geom, mat, list.length);
          list.forEach(([v, q], i) => im.setMatrixAt(i, M.compose(P.set(...v), tq(q), one)));
          im.computeBoundingSphere();
          group.add(im);
        }
        view.scene.add(group);
        stands.push({origin, group, r: 1100});
      }
    });
  }

  /** The point `s` metres along road `i`: {x, z, yaw (toward its end)}. */
  function pointAt(i, s) {
    const S = lens[i], pts = roads[i].pts;
    let k = 1;
    while (k < S.length - 1 && S[k] < s) k++;
    const a = pts[k - 1], b = pts[k], t = Math.max(0, Math.min(1, (s - S[k - 1]) / Math.max(1e-6, S[k] - S[k - 1])));
    return {x: a[0] + (b[0] - a[0]) * t, z: a[1] + (b[1] - a[1]) * t, yaw: Math.atan2(-(b[0] - a[0]), -(b[1] - a[1]))};
  }
  /** Metres from (x, z) to the edge of road `i` (negative on the slab). */
  function offRoad(i, x, z) {
    const n = closest(i, x, z);
    return n.d - roads[i].width / 2;
  }
  function closest(i, x, z) {
    const pts = roads[i].pts, S = lens[i];
    let best = {d: Infinity, s: 0, side: 1};
    // Coarse first: every 8th point, then the pieces beside it.
    let k0 = 0, d0 = Infinity;
    for (let k = 0; k < pts.length; k += 8) { const d = Math.hypot(pts[k][0] - x, pts[k][1] - z); if (d < d0) { d0 = d; k0 = k; } }
    for (let k = Math.max(1, k0 - 8); k <= Math.min(pts.length - 1, k0 + 9); k++) {
      const a = pts[k - 1], b = pts[k], dx = b[0] - a[0], dz = b[1] - a[1], L2 = dx * dx + dz * dz || 1e-9;
      const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / L2));
      const px = x - a[0] - dx * t, pz = z - a[1] - dz * t, d = Math.hypot(px, pz);
      if (d < best.d) best = {d, s: S[k - 1] + Math.sqrt(L2) * t, side: -dz * px + dx * pz >= 0 ? 1 : -1};
    }
    return best;
  }

  // ---- signs at the ways out of the nodes: where this road goes and how far
  const nodeName = (id) => R.data.nodes.find((n) => n.id === id)?.name ?? R.data.subplaces?.find?.((n) => n.id === id)?.name ?? '';
  function signTexture(lines, name, danger) {
    const c = document.createElement('canvas'); c.width = 768; c.height = 320;
    const x = c.getContext('2d', {willReadFrequently: true});
    x.fillStyle = '#0f2b38'; x.fillRect(0, 0, 768, 320);
    x.strokeStyle = '#e9f1f4'; x.lineWidth = 8; x.strokeRect(12, 12, 744, 296);
    x.textBaseline = 'middle';
    x.fillStyle = '#9fd8ea'; x.font = `600 40px ${FONT}`; x.fillText(name, 44, 62);
    if (danger >= 2) { x.fillStyle = '#f2c230'; x.font = `700 40px ${FONT}`; x.textAlign = 'right'; x.fillText('ОПАСНЫЙ УЧАСТОК', 724, 62); x.textAlign = 'left'; }
    lines.forEach(([t, km], i) => {
      x.fillStyle = '#ffffff';
      let f = 74; x.font = `700 ${f}px ${FONT}`;
      while (x.measureText(t).width > 520 && f > 40) { f -= 4; x.font = `700 ${f}px ${FONT}`; }
      x.fillText(t, 44, 150 + i * 96);
      x.textAlign = 'right'; x.font = `600 62px ${FONT}`; x.fillText(km, 724, 150 + i * 96); x.textAlign = 'left';
    });
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    return slimTexture(t);
  }
  {
    const back = new THREE.MeshStandardMaterial({color: 0xaeb6bb, roughness: 0.6});
    const leg = new THREE.CylinderGeometry(0.07, 0.07, 3.3, 10); leg.translate(0, 1.65, 0);
    const board = new THREE.BoxGeometry(3.0, 1.25, 0.06), face = new THREE.PlaneGeometry(3.0, 1.25);
    roads.forEach((r, ri) => {
      const total = lens[ri][lens[ri].length - 1];
      if (total < 260 || r.hidden) return;
      for (const [end, other] of [[0, r.b], [1, r.a]]) {
        const s = end ? total - 62 : 62, p = pointAt(ri, s), yaw = end ? p.yaw + Math.PI : p.yaw; // the way out of this node
        const off = r.width / 2 + 2.6, x = p.x + Math.cos(yaw) * off, z = p.z - Math.sin(yaw) * off;
        const lines = [[nodeName(other), `${(total / 1000).toFixed(1).replace('.', ',')} км`]];
        // One node on, by the longest way out of there.
        const next = roads.map((q, j) => [q, j]).filter(([q]) => q !== r && !q.hidden && (q.a === other || q.b === other)).sort((a, b) => (CLASS[b[0].class] - CLASS[a[0].class]) || lens[b[1]].at(-1) - lens[a[1]].at(-1))[0];
        if (next) { const to = next[0].a === other ? next[0].b : next[0].a; if (nodeName(to)) lines.push([nodeName(to), `${((total + lens[next[1]].at(-1)) / 1000).toFixed(1).replace('.', ',')} км`]); }
        const tex2 = signTexture(lines, r.name, r.danger ?? 0);
        const group = new THREE.Group(); group.name = 'road-sign';
        const mat = new THREE.MeshStandardMaterial({map: tex2, emissive: 0xffffff, emissiveMap: tex2, emissiveIntensity: 0.35, roughness: 0.55});
        const b1 = new THREE.Mesh(board, back), f1 = new THREE.Mesh(face, mat);
        b1.position.set(0, 2.75, 0); f1.position.set(0, 2.75, 0.034);
        for (const lx of [-1.1, 1.1]) { const l = new THREE.Mesh(leg, back); l.position.set(lx, 0, -0.08); group.add(l); }
        group.add(b1, f1);
        const origin = geo.point(x, z);
        // Its face to the one who drives out of the node (it looks back along the way), turned a little in.
        group.quaternion.copy(tq(geo.level(x, z, yaw - 8 * D2R)));
        view.scene.add(group);
        stands.push({origin, group, r: 700});
      }
    });
  }

  let near = null, nearT = -1;
  // (descriptors: Object.assign would freeze the getters at their first value)
  return Object.defineProperties(self, Object.getOwnPropertyDescriptors({
    pointAt, closest, lens,
    len: (i) => lens[i][lens[i].length - 1],
    /** The nearest road to a district point: {i, road, s, d (to its middle), side, edge}. */
    nearest(x, z) {
      let best = null;
      roads.forEach((r, i) => { const c = closest(i, x, z); if (!best || c.d < best.d) best = {i, road: r, ...c, edge: c.d - r.width / 2}; });
      return best;
    },
    /** The road under or beside the eyes, four times a second. */
    get here() {
      if (g.t - nearT > 0.25 || g.t < nearT) { nearT = g.t; const p = geo.xz(R.game.eyeWorld()); near = self.nearest(...p); }
      return near;
    },
    draw(eye) {
      lamps();
      const c = sub(eye, MOON_C);
      U.uRdC.value.set(dot(c, F.x), dot(c, F.y), dot(c, F.z));
      for (const s of stands) {
        const on = dist(s.origin, eye) < s.r;
        s.group.visible = on;
        if (on) s.group.position.set(s.origin[0] - eye[0], s.origin[1] - eye[1], s.origin[2] - eye[2]);
      }
    },
    uniforms: U,
    /** Starts for the debugger: on the verge of the main road, looking along it. */
    get jumps() {
      const i = roads.findIndex((r) => r.id === 'r1'), out = [];
      if (i < 0) return out;
      const at = (s, right) => { const p = pointAt(i, s); return [p.x + Math.cos(p.yaw) * right, p.z - Math.sin(p.yaw) * right]; };
      out.push({id: 'road-main', label: 'Главный тракт: у обочины', group: 'roads', at: {xz: at(420, 6.4), look: [...at(520, 0), 1]}});
      out.push({id: 'road-sign', label: 'Главный тракт: указатель у посёлка', group: 'roads', at: {xz: at(48, 3), look: [...at(66, 7), 2.4]}});
      return out;
    },
  }));
}
