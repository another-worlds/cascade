// Write crates/cascade-core/data/mvp-places.json: the layout of the four
// MVP places (the city by the river fork, the main station, the belt
// station, the moon settlement). Seeded and deterministic: the same seed
// writes the same file, byte for byte.
//
// Usage: node apps/mvp/tools/gen-places.mjs [--seed=N] [--pkg=DIR] [--out=FILE]
//   --pkg  the wasm core (cascade_web.js + _bg.wasm) used to sample the moon
//          surface under the settlement and the outpost; default
//          /home/claude/sim2d-dist/pkg. Without it they sit at the moon radius.
//
// Every coordinate is in the place frame, metres, y up (ARCHITECTURE.md).
// Ships enter every hangar and land on every pad nose to −z (north), the way
// the core puts a ship on a pad.
import {writeFileSync, readFileSync, existsSync} from 'node:fs';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {dirname, resolve} from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const args = Object.fromEntries(process.argv.slice(2).map((a) => {
  const i = a.indexOf('=');
  return i < 0 ? [a.replace(/^--/, ''), true] : [a.slice(2, i), a.slice(i + 1)];
}));
const SEED = Number(args.seed ?? 20261221);
const OUT = resolve(args.out ?? resolve(here, '../../../crates/cascade-core/data/mvp-places.json'));
// The seed of the world the page opens (src/main.mjs, ?seed): the moon's ground
// is sampled in that world, or the places there would sit in a pit or on a peak.
const WORLD_SEED = 205;
const PKG = args.pkg ?? '/home/claude/sim2d-dist/pkg';

// ---------- small helpers ----------

function mulberry32(a) {
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const r2 = (v) => Math.round(v * 100) / 100;
const r3 = (v) => Math.round(v * 1000) / 1000;
const v2 = (a) => a.map(r2);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smoothstep = (e0, e1, x) => { const t = clamp((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;
const norm = (v) => { const l = Math.hypot(...v); return v.map((x) => x / l); };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

function polyDist(points, x, z) {
  let best = Infinity;
  for (let i = 0; i + 1 < points.length; i++) {
    const [ax, az] = points[i], [bx, bz] = points[i + 1];
    const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz;
    const t = l2 > 0 ? clamp(((x - ax) * dx + (z - az) * dz) / l2, 0, 1) : 0;
    const px = ax + dx * t - x, pz = az + dz * t - z;
    best = Math.min(best, Math.hypot(px, pz));
  }
  return best;
}

/** A place under construction: ids are unique, boxes are sorted min/max. */
class Place {
  constructor(id, name) {
    this.id = id; this.name = name;
    this.solids = []; this.floors = []; this.terminals = []; this.pads = [];
    this.rooms = []; this.hangars = []; this.decor = []; this.ids = new Set();
    this.n = 0;
  }
  uid(id, cat = 'solid') {
    if (!id) id = `${this.id}_${cat === 'solid' ? 's' : cat[0]}${++this.n}`;
    if (this.ids.has(cat + ':' + id)) throw new Error('duplicate id ' + id);
    this.ids.add(cat + ':' + id);
    return id;
  }
  solid(kind, a, b, extra = {}) {
    const min = [0, 1, 2].map((i) => Math.min(a[i], b[i]));
    const max = [0, 1, 2].map((i) => Math.max(a[i], b[i]));
    if (max.some((v, i) => v - min[i] < 0.01)) return null;
    const s = {id: this.uid(extra.id), kind, min: v2(min), max: v2(max)};
    for (const [k, v] of Object.entries(extra)) if (k !== 'id') s[k] = v;
    this.solids.push(s);
    return s;
  }
  floor(id, x0, z0, x1, z1, y) {
    this.floors.push({id: this.uid(id, 'floor'), min: v2([Math.min(x0, x1), Math.min(z0, z1)]), max: v2([Math.max(x0, x1), Math.max(z0, z1)]), y: r2(y)});
  }
  terminal(id, kind, pos, facing, name, extra = {}) {
    this.terminals.push({id: this.uid(id, 'terminal'), kind, pos: v2(pos), facing: facing.map(r3), name, ...extra});
  }
  pad(id, center, size, name, extra = {}) {
    this.pads.push({id: this.uid(id, 'pad'), center: v2(center), size, name, ...extra});
  }
  room(id, kind, min, max, extra = {}) {
    const r = {id, kind, min: v2(min), max: v2(max), ...extra};
    this.rooms.push(r);
    return r;
  }
}

// Ship 18 × 10 m, 6 m clear on every side: a pad is 22 (x) × 30 (z).
const PAD = [22, 30];
// Hangar of ТЗ 03: 56 × 40 × 16, gate 30 × 12, walls 1.5 m.
const HANGAR = {w: 56, d: 40, h: 16, gw: 30, gh: 12, wall: 1.5, roof: 1.5};

/**
 * Subtract rooms (open boxes) from a block and return the filled rest as a
 * few merged boxes: the walls, slabs and dense volume around the rooms.
 */
function carveBlock(block, rooms) {
  const xs = new Set([block.min[0], block.max[0]]);
  const ys = new Set([block.min[1], block.max[1]]);
  const zs = new Set([block.min[2], block.max[2]]);
  const inside = (v, a, b) => v > a && v < b;
  for (const r of rooms) {
    for (const [set, i] of [[xs, 0], [ys, 1], [zs, 2]]) {
      for (const v of [r.min[i], r.max[i]]) if (inside(v, block.min[i], block.max[i])) set.add(v);
    }
  }
  const X = [...xs].sort((a, b) => a - b), Y = [...ys].sort((a, b) => a - b), Z = [...zs].sort((a, b) => a - b);
  const nx = X.length - 1, ny = Y.length - 1, nz = Z.length - 1;
  const filled = new Uint8Array(nx * ny * nz);
  const idx = (i, j, k) => (k * ny + j) * nx + i;
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const c = [(X[i] + X[i + 1]) / 2, (Y[j] + Y[j + 1]) / 2, (Z[k] + Z[k + 1]) / 2];
    const open = rooms.some((r) => c.every((v, a) => v > r.min[a] && v < r.max[a]));
    filled[idx(i, j, k)] = open ? 0 : 1;
  }
  // Greedy merge: grow along x, then z, then y.
  const used = new Uint8Array(filled.length);
  const out = [];
  for (let j = 0; j < ny; j++) for (let k = 0; k < nz; k++) for (let i = 0; i < nx; i++) {
    if (!filled[idx(i, j, k)] || used[idx(i, j, k)]) continue;
    let i1 = i;
    while (i1 + 1 < nx && filled[idx(i1 + 1, j, k)] && !used[idx(i1 + 1, j, k)]) i1++;
    const rowOk = (jj, kk) => { for (let q = i; q <= i1; q++) if (!filled[idx(q, jj, kk)] || used[idx(q, jj, kk)]) return false; return true; };
    let k1 = k;
    while (k1 + 1 < nz && rowOk(j, k1 + 1)) k1++;
    const slabOk = (jj) => { for (let kk = k; kk <= k1; kk++) if (!rowOk(jj, kk)) return false; return true; };
    let j1 = j;
    while (j1 + 1 < ny && slabOk(j1 + 1)) j1++;
    for (let jj = j; jj <= j1; jj++) for (let kk = k; kk <= k1; kk++) for (let q = i; q <= i1; q++) used[idx(q, jj, kk)] = 1;
    out.push({min: [X[i], Y[j], Z[k]], max: [X[i1 + 1], Y[j1 + 1], Z[k1 + 1]]});
  }
  return out;
}

/** A hangar's open volumes (interior and gate) for carveBlock, gate on +z. */
function hangarRooms(cx, y0, zBack) {
  const H = HANGAR;
  const zFront = zBack + H.d;
  const interior = {min: [cx - H.w / 2 + H.wall, y0, zBack + H.wall], max: [cx + H.w / 2 - H.wall, y0 + H.h, zFront - H.wall]};
  const gate = {min: [cx - H.gw / 2, y0, zFront - H.wall - 0.01], max: [cx + H.gw / 2, y0 + H.gh, zFront + 0.01]};
  return {interior, gate, zFront};
}

/** A free-standing hangar shell as solids (walls, gate lintel, roof). */
function hangarShell(P, id, cx, y0, zBack) {
  const H = HANGAR;
  const x0 = cx - H.w / 2, x1 = cx + H.w / 2, z0 = zBack, z1 = zBack + H.d, y1 = y0 + H.h;
  const k = 'hangar';
  P.solid(k, [x0, y0, z0], [x0 + H.wall, y1, z1], {id: `${id}_wall_w`});
  P.solid(k, [x1 - H.wall, y0, z0], [x1, y1, z1], {id: `${id}_wall_e`});
  // Back wall with a 2 m people door in the middle-left.
  const dx = cx - 16;
  P.solid(k, [x0 + H.wall, y0, z0], [dx - 1, y1, z0 + H.wall], {id: `${id}_wall_n1`});
  P.solid(k, [dx + 1, y0, z0], [x1 - H.wall, y1, z0 + H.wall], {id: `${id}_wall_n2`});
  P.solid(k, [dx - 1, y0 + 2.6, z0], [dx + 1, y1, z0 + H.wall], {id: `${id}_wall_n3`});
  P.solid(k, [x0 + H.wall, y0, z1 - H.wall], [cx - H.gw / 2, y1, z1], {id: `${id}_front_w`});
  P.solid(k, [cx + H.gw / 2, y0, z1 - H.wall], [x1 - H.wall, y1, z1], {id: `${id}_front_e`});
  P.solid(k, [cx - H.gw / 2, y0 + H.gh, z1 - H.wall], [cx + H.gw / 2, y1, z1], {id: `${id}_lintel`});
  P.solid('roof', [x0, y1, z0], [x1, y1 + H.roof, z1], {id: `${id}_roof`});
  return {door: [dx, y0, z0]};
}

function hangarRecord(P, id, n, cx, y0, zBack, extra = {}) {
  const H = HANGAR;
  P.hangars.push({id, n, center: v2([cx, y0, zBack + H.d / 2]), size: [H.w, H.d, H.h], gate: [H.gw, H.gh], gate_dir: [0, 0, 1], ...extra});
}

// ---------- the city ----------

const CITY_Y = 20;
const RIVERS = [
  // The north arm comes from the hills to the north-north-east.
  {name: 'north', width: 140, points: [[12000, -21000], [10500, -14500], [7800, -8600], [4800, -3900], [2400, -1250], [1100, -420], [560, -199], [-120, -199], [-300, 0]]},
  // The south arm comes from the east.
  {name: 'south', width: 140, points: [[21000, -6500], [15200, -2800], [9200, 1300], [4900, 1650], [2300, 1000], [1050, 360], [560, 199], [-120, 199], [-300, 0]]},
  // Together they flow west-south-west to the sea.
  {name: 'main', width: 220, points: [[-300, 0], [-1500, 70], [-3600, 820], [-6400, 1900], [-10500, 2700], [-16000, 3300], [-23000, 5300], [-31500, 7200]]},
];
const QUAY_LEVEL = -1;          // the quay wall stands where the ground is 1 m under the water line
const FLAT_R = 7000;

function riverBoxes() {
  return RIVERS.map((r) => {
    const xs = r.points.map((p) => p[0]), zs = r.points.map((p) => p[1]);
    const pad = r.width * 1.5 + 1;
    return {...r, min: [Math.min(...xs) - pad, Math.min(...zs) - pad], max: [Math.max(...xs) + pad, Math.max(...zs) + pad]};
  });
}
const RB = riverBoxes();

/** The ground height inside the flat city, as the core carves it. */
function cityGround(x, z) {
  let h = CITY_Y;
  for (const r of RB) {
    if (x < r.min[0] || x > r.max[0] || z < r.min[1] || z > r.max[1]) continue;
    const d = polyDist(r.points, x, z), half = r.width / 2;
    if (d < half + r.width) h = lerp(-4, h, smoothstep(half, half + r.width, d));
  }
  return h;
}

/** Marching squares: contour lines of f = level, land (f > level) on the left. */
function contours(f, level, x0, z0, x1, z1, step, keep) {
  const nx = Math.round((x1 - x0) / step), nz = Math.round((z1 - z0) / step);
  const v = new Float32Array((nx + 1) * (nz + 1));
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) v[j * (nx + 1) + i] = f(x0 + i * step, z0 + j * step) - level;
  const segs = [];
  const P = (i, j) => [x0 + i * step, z0 + j * step];
  const interp = (a, b, va, vb) => { const t = va / (va - vb); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; };
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const c = [P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1)];
    const cv = [v[j * (nx + 1) + i], v[j * (nx + 1) + i + 1], v[(j + 1) * (nx + 1) + i + 1], v[(j + 1) * (nx + 1) + i]];
    const mid = [(c[0][0] + c[2][0]) / 2, (c[0][1] + c[2][1]) / 2];
    if (keep && !keep(mid[0], mid[1])) continue;
    // Edge crossings around the cell, in order; each crossing from land to water or back.
    const pts = [];
    for (let e = 0; e < 4; e++) {
      const a = e, b = (e + 1) % 4;
      if ((cv[a] > 0) !== (cv[b] > 0)) pts.push({p: interp(c[a], c[b], cv[a], cv[b]), out: cv[a] > 0});
    }
    // Pair crossings: walking the cell boundary counter-clockwise (x right, z down
    // means the corner order above is clockwise on screen); pair land→water with
    // the next water→land so the land stays on one side.
    if (pts.length === 2) {
      const [a, b] = pts;
      segs.push(a.out ? [b.p, a.p] : [a.p, b.p]);
    } else if (pts.length === 4) {
      const centre = (cv[0] + cv[1] + cv[2] + cv[3]) / 4;
      const order = centre > 0 ? [[1, 2], [3, 0]] : [[0, 1], [2, 3]];
      for (const [p, q] of order) {
        const a = pts[p], b = pts[q];
        segs.push(a.out ? [b.p, a.p] : [a.p, b.p]);
      }
    }
  }
  // Chain segments into polylines.
  const key = (p) => `${Math.round(p[0] * 8)},${Math.round(p[1] * 8)}`;
  const starts = new Map();
  segs.forEach((s, i) => starts.set(key(s[0]), i));
  const used = new Uint8Array(segs.length);
  const ends = new Map();
  segs.forEach((s, i) => ends.set(key(s[1]), i));
  const lines = [];
  for (let i = 0; i < segs.length; i++) {
    if (used[i]) continue;
    // Walk back to the start of this chain.
    let s = i, guard = 0;
    while (ends.has(key(segs[s][0])) && !used[ends.get(key(segs[s][0]))] && ends.get(key(segs[s][0])) !== i && guard++ < 1e6) s = ends.get(key(segs[s][0]));
    const line = [segs[s][0]];
    let cur = s;
    while (cur !== undefined && !used[cur]) {
      used[cur] = 1;
      line.push(segs[cur][1]);
      cur = starts.get(key(segs[cur][1]));
    }
    if (line.length > 2) lines.push(line);
  }
  return lines;
}

function simplify(points, tol) {
  if (points.length < 3) return points;
  const keep = new Uint8Array(points.length);
  keep[0] = keep[points.length - 1] = 1;
  const stack = [[0, points.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop();
    let best = -1, bi = -1;
    for (let i = a + 1; i < b; i++) {
      const d = polyDist([points[a], points[b]], points[i][0], points[i][1]);
      if (d > best) { best = d; bi = i; }
    }
    if (best > tol) { keep[bi] = 1; stack.push([a, bi], [bi, b]); }
  }
  return points.filter((_, i) => keep[i]);
}

// The city (showcase, 22.12): a Lorville-like walled industrial city on the
// river fork. A wall of warm concrete round an octagon 3.2 km across, the
// spaceport «Каскад» (Терминал 1) at the tip of the strelka with
// «Площадка 1», a hab tower with the apartment where the day starts and a
// glass lift down to the street, the boulevard to the giant «Башня Каскад»
// in the middle, the business district round it, stepped industrial blocks
// with chimneys and cooling towers, an elevated metro, traffic over the
// roofs. Our own names and designs; decided by the agent as Star Citizen's
// Lorville does it, Лёша не смотрел.
const WALL = {cx: 1250, cz: 0, a: 1600, h: 185, t: 30, base: 52, baseH: 34};
const R_P = 1_000_000, R_M = 300_000, MOON = [0, 60_000_000, 0];
const HQ = {x: 1250, z: 0};
const FY = CITY_Y + 120;          // the apartment's floor
const TOWER7 = {x0: 10, x1: 66, z0: -96, z1: -48, h: 156};
const LIFT = {x0: 66.2, x1: 69.4, z0: -69.2, z1: -66.2};
const STREET = {z0: -46, z1: -14};
const HALL = {x0: -100, x1: -30, z0: -40, z1: 16, h: 24};
const METRO = {z: -6, y: CITY_Y + 14, x0: -16, x1: 1100};

function wallSides() {
  const Rc = WALL.a / Math.cos(Math.PI / 8);
  const V = [];
  for (let k = 0; k < 8; k++) {
    const th = Math.PI / 8 + k * Math.PI / 4;
    V.push([WALL.cx + Rc * Math.cos(th), WALL.cz + Rc * Math.sin(th)]);
  }
  // Side k runs from V[k-1] to V[k]; its outward normal is at angle k·45°.
  return V.map((v, k) => ({k, a: V[(k + 7) % 8], b: v, n: [Math.cos(k * Math.PI / 4), Math.sin(k * Math.PI / 4)]}));
}
const SIDES = wallSides();
/** How far inside the wall (metres to the nearest side's centre line; negative outside). */
function insideWall(x, z) {
  let m = Infinity;
  for (const s of SIDES) m = Math.min(m, WALL.a - ((x - WALL.cx) * s.n[0] + (z - WALL.cz) * s.n[1]));
  return m;
}

/** The AABB of a rotated rectangle (centre line a→b, thickness t). */
function segBox(a, b, t, y0, y1) {
  const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz);
  const nx = -dz / L * t / 2, nz = dx / L * t / 2;
  const xs = [a[0] + nx, a[0] - nx, b[0] + nx, b[0] - nx], zs = [a[1] + nz, a[1] - nz, b[1] + nz, b[1] - nz];
  return [[Math.min(...xs), y0, Math.min(...zs)], [Math.max(...xs), y1, Math.max(...zs)]];
}

function buildCity(rng) {
  const P = new Place('city', 'Город Каскад');
  const Y = CITY_Y;

  // --- the quays: the line where the water meets the city, land on the left ---
  const inCity = (x, z) => Math.hypot(x, z) < FLAT_R - 600;
  const lines = contours(cityGround, QUAY_LEVEL, -FLAT_R, -FLAT_R, FLAT_R, FLAT_R, 8, inCity);
  const quays = [];
  for (const line of lines) {
    const pts = simplify(line, 0.6);
    const out = [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
      const t = norm([b[0] - a[0], b[1] - a[1]]);
      const left = [-t[1], t[0]];
      let side = cityGround(pts[i][0] + left[0] * 4, pts[i][1] + left[1] * 4) > QUAY_LEVEL ? 1 : -1;
      let w = 0;
      for (w = 4; w < 320; w += 4) if (cityGround(pts[i][0] + left[0] * side * w, pts[i][1] + left[1] * side * w) >= Y - 0.02) break;
      out.push([r2(pts[i][0]), r2(pts[i][1]), w]);
      if (i === 0) out.side = side;
    }
    if (out.length > 1) quays.push({side: out.side, points: out});
  }

  // --- the strelka: the raised stone spit between the arms, its tip at the confluence ---
  let tip = 0;
  for (let x = 100; x > -400; x -= 0.5) if (cityGround(x, 0) < QUAY_LEVEL) { tip = x + 0.5; break; }
  const tipX = Math.ceil(tip);
  const SX1 = 320;
  P.solid('quay', [tipX, -6, -100], [SX1, Y, 100], {id: 'city_strelka'});
  const pierX0 = -170;
  P.solid('pier', [pierX0, Y - 4, -40], [tipX, Y, 40], {id: 'city_pier'});
  for (const px of [pierX0 + 6, pierX0 + 24, (pierX0 + tipX) / 2 + 8]) for (const pz of [-34, 0, 34]) {
    if (px > tipX - 2) continue;
    P.solid('pylon', [px - 1.5, -6, pz - 1.5], [px + 1.5, Y - 4, pz + 1.5]);
  }
  const padC = [-136, Y, 0];
  P.pad('city_pad_1', padC, PAD, 'Площадка 1', {number: '1', open: true});
  P.floor('city_pier_deck', pierX0, -40, tipX, 40, Y);
  P.floor('city_strelka_deck', tipX, -100, SX1, 100, Y);
  const cell = 16, R = 1700;
  const reserved = [[tipX - 2, -102, SX1 + 2, 102], [pierX0, -42, tipX, 42]];
  const isBank = (x, z) => { const h = cityGround(x, z); return h > QUAY_LEVEL + 0.2 && h < Y - 0.05; };
  for (let z = -R; z < R; z += cell) {
    let run = null;
    // Only solids: what the eye sees there is the page's smooth fill between
    // the quay wall and the plaza.
    const flush = () => { if (run) { P.solid('bank', [run[0], -6, z], [run[1], Y, z + cell], {hidden: true}); run = null; } };
    for (let x = -R; x < R; x += cell) {
      const corners = [[x, z], [x + cell, z], [x, z + cell], [x + cell, z + cell], [x + cell / 2, z + cell / 2]];
      const dry = corners.every(([a, b]) => cityGround(a, b) > QUAY_LEVEL + 0.2);
      const slope = corners.some(([a, b]) => isBank(a, b));
      const res = reserved.some(([a, b, c, d]) => x + cell > a && x < c && z + cell > b && z < d);
      if (dry && slope && !res) { if (run && run[1] === x) run[1] = x + cell; else { flush(); run = [x, x + cell]; } } else flush();
    }
    flush();
  }

  // ================= the hab tower «Жилой блок 7» and the apartment =================
  const T = TOWER7;
  const aptR = {min: [55, FY, -79], max: [66.01, FY + 3.4, -69.4]};
  const aptDoor = {min: [57, FY, -69.41], max: [58.6, FY + 2.3, -68.99]};
  const corridor = {min: [42, FY, -69], max: [65.5, FY + 2.8, -66.4]};
  const corrPass = {min: [65.49, FY, -69], max: [66.01, FY + 2.6, -66.4]};
  const lobby = {min: [36, Y, -74], max: [65.5, Y + 6, -50]};
  const lobbyPass = {min: [65.49, Y, -69], max: [66.01, Y + 2.6, -66.4]};
  const lobbyDoor = {min: [44, Y, -50.01], max: [50, Y + 3.4, -47.99]};
  const towerRooms = [aptR, aptDoor, corridor, corrPass, lobby, lobbyPass, lobbyDoor];
  P.room('city_apartment', 'apartment', aptR.min, aptR.max, {name: 'Квартира 7-120'});
  P.room('city_hab_corridor', 'home_corridor', corridor.min, corridor.max);
  P.room('city_hab_lobby', 'home_lobby', lobby.min, lobby.max, {name: 'Вестибюль'});
  for (const b of carveBlock({min: [T.x0, Y, T.z0], max: [T.x1, Y + T.h, T.z1]}, towerRooms)) P.solid('hab', b.min, b.max, {style: 'hab7'});
  // Crown of the tower: a set-back top with a lit name band.
  P.solid('hab', [T.x0 + 5, Y + T.h, T.z0 + 5], [T.x1 - 5, Y + T.h + 10, T.z1 - 5], {id: 'city_hab_top', style: 'lv_dark'});
  // The window wall of the apartment: glass from the floor to the ceiling.
  P.solid('glass', [65.6, FY, -79], [66.01, FY + 3.4, -69.4], {id: 'city_apartment_window'});
  // The lift's shaft frame stands outside the east face (glass car, rails).
  for (const r of [aptR, corridor, lobby]) P.floor(null, r.min[0], r.min[2], Math.min(r.max[0], 65.5), r.max[2], r.min[1]);
  P.floor('city_apartment_door', 57, -69.4, 58.6, -69, FY);
  P.floor('city_hab_lobby_door', 44, -50, 50, -48, Y);
  P.floor('city_hab_corr_pass', 65.5, -69, 66, -66.4, FY);
  P.floor('city_hab_lobby_pass', 65.5, -69, 66, -66.4, Y);
  const home = {
    tower: {min: [T.x0, Y, T.z0], max: [T.x1, Y + T.h, T.z1]},
    fy: FY,
    apt: {min: aptR.min, max: [66, aptR.max[1], aptR.max[2]]},
    door: {min: [57, FY, -69.45], max: [58.6, FY + 2.3, -68.95], panel: [59.05, FY + 1.25, -69.42], facing: [0, 0, -1]},
    bed: {min: [58.2, FY, -79], max: [62.6, FY + 0.55, -76.6]},
    kitchen: {min: [55, FY, -79], max: [55.7, FY + 0.92, -74.4]},
    wardrobe: {min: [55, FY, -73.8], max: [55.75, FY + 2.4, -70.2]},
    coffee: [55.38, FY + 0.92, -77.6],
    cup: [55.42, FY + 0.92, -76.7],
    screen: {pos: [62.4, FY + 1.75, -69.43], facing: [0, 0, -1], w: 3.2, h: 1.8},
    // Waking: lying on the bed, the head at its west end, the eyes toward the window.
    wake: {lie: [58.95, FY + 1.08, -77.8], sit: [60.4, FY + 1.3, -77.0], stand: [61.4, FY + 1.65, -75.4], yaw0: -1.6, pitch0: -0.05, yaw1: -1.62, pitch1: -0.04},
    lift: {car: [LIFT.x0, LIFT.z0, LIFT.x1, LIFT.z1], pass: [65.5, -69, 66, -66.4], floors: [Y, FY], names: ['Улица', 'Квартиры · 120 м'], speed: 7, start: 1, rails: [67.4, -69.9, 68.2, -65.5]},
    // The walk out: bed → door → corridor → the lift car (at the top), and
    // from the car at the bottom → lobby → the street door.
    walk_up: [[61.4, -75.4], [58.6, -71.4], [57.8, -70.2], [57.8, -67.7], [65.2, -67.7], [67.8, -67.7]],
    walk_down: [[67.8, -67.7], [65, -67.7], [56, -64], [47, -54], [47, -48.6], [47, -44]],
  };
  // The street door's sign and the rent terminal on the tower's south face.
  P.terminal('city_rent', 'rent', [54.5, Y + 1.3, -47.8], [0, 0, 1], 'Аренда');

  // ================= the spaceport hall «Терминал 1» =================
  const H = HALL;
  const hallIn = {min: [H.x0 + 1.5, Y, H.z0 + 1.5], max: [H.x1 - 1.5, Y + H.h - 1.5, H.z1 - 1.5]};
  const hallEast = {min: [H.x1 - 1.51, Y, -38], max: [H.x1 + 0.01, Y + 10, -18]};
  const hallWest = {min: [H.x0 - 0.01, Y, -22], max: [H.x0 + 1.51, Y + 8, -4]};
  P.room('city_terminal_hall', 'hall', hallIn.min, hallIn.max, {name: 'Терминал 1'});
  for (const b of carveBlock({min: [H.x0, Y, H.z0], max: [H.x1, Y + H.h, H.z1]}, [hallIn, hallEast, hallWest])) P.solid('terminal', b.min, b.max, {style: 'teasa'});
  // The contract board in the hall, facing the people who come in.
  const board = {x0: -62, x1: -57.5, z0: -12.2, z1: -11};
  P.solid('kiosk', [board.x0, Y, board.z0], [board.x1, Y + 3.9, board.z1], {id: 'city_board', style: 'board'});
  P.terminal('city_contracts', 'contracts', [(board.x0 + board.x1) / 2, Y + 1.3, board.z0 - 0.15], [0, 0, -1], 'Доска контрактов');
  // Columns in two rows.
  for (const x of [-86, -72, -44]) for (const z of [-30, 6]) P.solid('column', [x - 1.1, Y, z - 1.1], [x + 1.1, Y + H.h - 1.5, z + 1.1], {style: 'teasa_col'});
  // The market stall (the shop) on the street.
  P.solid('stall', [10, Y, -13.6], [16, Y + 1.1, -10.2], {id: 'city_shop_stall', style: 'stall'});
  P.terminal('city_shop', 'shop', [13, Y + 1.2, -13.8], [0, 0, -1], 'Магазин');
  // Cargo lift for Площадка 1, by the ship's tail.
  P.terminal('city_cargo', 'cargo', [padC[0] + PAD[0] / 2 + 6, Y, 11], [0, 0, -1], 'Грузовой лифт · Площадка 1', {platform: [8, 6]});

  // --- the old embankment walk (the first spawn, kept for the debugger) and the new one ---
  const oldSpawn = [6, Y + 1.8, -80];
  const spawn = [home.wake.stand[0], FY + 1.8, home.wake.stand[2]];
  const walk = [[47, -44], [47, -30], [-28, -28], [-60, -21], [-92, -14], [-104, -12], [padC[0] + PAD[0] / 2, -9]];

  const rail = (id, a, b) => P.solid('railing', a, b, {id});
  const TX0 = tipX + 6, TX1 = SX1 - 4, S0 = 150;
  const LV = [[14, -105, -100], [8, -110, -105], [2, -119, -110]];
  LV.forEach(([top, z0, z1], i) => P.solid('quay', [TX0, -6, z0], [TX1, top, z1], {id: `city_terrace_${i + 1}`, style: 'terrace'}));
  const flight = (id, x0, dir, zA, zB, top, low) => {
    for (let i = 0; i < 30; i++) {
      const a = x0 + dir * i * 0.4, b = a + dir * 0.4;
      P.solid('step', [Math.min(a, b), low, zA], [Math.max(a, b), r2(top - 0.2 * (i + 1)), zB], {id: `${id}_${i + 1}`, style: 'terrace'});
    }
  };
  flight('city_flight_1', S0, -1, -102.2, -100, Y, 14);
  flight('city_flight_2', S0 - 14, 1, -107.2, -105, 14, 8);
  flight('city_flight_3', S0, -1, -112.2, -110, 8, 2);
  rail('city_rail_n', [tipX, Y, -100], [S0 - 1.8, Y + 1.1, -99.8]);
  rail('city_rail_n2', [S0 + 0.3, Y, -100], [SX1, Y + 1.1, -99.8]);
  rail('city_rail_t1', [TX0, 14, -105.2], [S0 - 14 - 0.3, 15.1, -105]);
  rail('city_rail_t1b', [S0 - 12, 14, -105.2], [TX1, 15.1, -105]);
  rail('city_rail_t2', [TX0, 8, -110.2], [S0 - 1.8, 9.1, -110]);
  rail('city_rail_t2b', [S0 + 0.3, 8, -110.2], [TX1, 9.1, -110]);
  rail('city_rail_q', [TX0, 2, -119], [TX1, 3.1, -118.8]);
  for (const [top, z0, z1] of LV) for (const x of [TX0, TX1 - 0.2]) rail(`city_rail_end_${top}_${x > 0 ? 'e' : 'w'}`, [x, top, z0], [x + 0.2, top + 1.1, z1]);
  rail('city_rail_pier_n', [pierX0, Y, -40], [tipX, Y + 1.1, -39.8]);
  rail('city_rail_pier_s', [pierX0, Y, 39.8], [tipX, Y + 1.1, 40]);
  rail('city_rail_pier_w', [pierX0, Y, -40], [pierX0 + 0.2, Y + 1.1, 40]);
  rail('city_rail_tip_n', [tipX, Y, -100], [tipX + 0.2, Y + 1.1, -40]);
  rail('city_rail_tip_s', [tipX, Y, 40], [tipX + 0.2, Y + 1.1, 100]);

  // Two hangars on the strelka's south quay, gates over the south arm.
  const hz = 100 - HANGAR.d;
  for (const [n, cx] of [[1, 2], [2, 72]]) {
    const id = `city_hangar_${n}`;
    hangarShell(P, id, cx, Y, hz);
    hangarRecord(P, id, n, cx, Y, hz, {name: `Ангар А${n}`, label: `А${n}`});
    P.pad(`city_hangar_${n}_pad`, [cx, Y, hz + HANGAR.d / 2 + 1], PAD, `Ангар А${n}`, {number: `А${n}`, hangar: id});
    P.terminal(`city_cargo_h${n}`, 'cargo', [cx + 20.5, Y, hz + 26], [-1, 0, 0], `Грузовой лифт · А${n}`, {platform: [6, 8]});
    if (n === 1) P.terminal('city_repair', 'repair', [cx - 26.5 + 0.3, Y + 1.3, hz + 14], [1, 0, 0], 'Ремонт');
  }
  rail('city_rail_s1', [tipX, Y, 99.8], [2 - 28, Y + 1.1, 100]);
  rail('city_rail_s2', [2 + 28, Y, 99.8], [72 - 28, Y + 1.1, 100]);
  rail('city_rail_s3', [72 + 28, Y, 99.8], [SX1, Y + 1.1, 100]);

  // ================= the strelka's buildings along the street =================
  // South side: a stepped workshop block with shopfronts (billboards on it).
  P.solid('block', [-26, Y, 0], [106, Y + 14, 46], {style: 'lv_shops'});
  P.solid('block', [-14, Y + 14, 8], [70, Y + 36, 42], {style: 'lv_block'});
  P.solid('block', [0, Y + 36, 14], [44, Y + 52, 38], {style: 'lv_dark'});
  // East of the hab tower: two worker blocks and a gantry between them.
  P.solid('block', [112, Y, -96], [196, Y + 22, -52], {style: 'lv_block'});
  P.solid('block', [122, Y + 22, -92], [186, Y + 74, -62], {style: 'lv_hab'});
  P.solid('block', [214, Y, -96], [310, Y + 26, -52], {style: 'lv_block'});
  P.solid('block', [226, Y + 26, -90], [300, Y + 96, -60], {style: 'lv_hab'});
  P.solid('gantry', [186, Y + 52, -82], [226, Y + 58, -72], {style: 'truss'});
  P.solid('block', [124, Y, 2], [200, Y + 20, 92], {style: 'lv_block'});
  P.solid('block', [134, Y + 20, 14], [190, Y + 58, 70], {style: 'lv_tan'});
  P.solid('block', [216, Y, 2], [312, Y + 28, 92], {style: 'lv_dark'});
  P.solid('block', [226, Y + 28, 20], [300, Y + 64, 80], {style: 'lv_block'});
  // North of the hall: the port authority with its control tower.
  P.solid('block', [-96, Y, -96], [-40, Y + 18, -52], {style: 'lv_block'});
  P.solid('tower', [-74, Y + 18, -80], [-62, Y + 84, -68], {style: 'lv_dark', shape: 'cyl_y'});
  P.solid('tower', [-79, Y + 84, -85], [-57, Y + 94, -63], {style: 'ctrl', shape: 'cyl_y'});
  P.solid('mast', [-68.6, Y + 94, -74.6], [-67.4, Y + 118, -73.4], {style: 'mast'});

  // The metro: an elevated line from the spaceport down the boulevard to the
  // tower, pillars every 36 m along its south edge (out of the walk).
  P.solid('metro', [METRO.x0, METRO.y - 1.4, METRO.z - 2.4], [METRO.x1, METRO.y, METRO.z + 2.4], {id: 'city_metro_beam', style: 'metro'});
  for (let x = METRO.x0 + 6; x < METRO.x1; x += 36) {
    if (cityGround(x, METRO.z) < Y - 0.05) continue;
    P.solid('metro', [x - 1, Y, METRO.z - 1], [x + 1, METRO.y - 1.4, METRO.z + 1], {style: 'metro'});
  }
  // The station «Терминал 1» over the street end, by the hall.
  P.solid('metro', [-18, METRO.y - 0.6, -12], [44, METRO.y - 0.2, 0], {id: 'city_metro_platform', style: 'metro'});
  P.solid('metro', [-18, METRO.y + 5.2, -13], [44, METRO.y + 5.8, 1], {id: 'city_metro_canopy', style: 'lv_dark'});

  // ================= the wall =================
  const wallSegs = [], towers = [], gates = [];
  for (const s of SIDES) {
    const L = Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1]);
    const n = Math.ceil(L / 30);
    const axis = s.k % 2 === 0;
    let run = null;
    const flushRun = () => {
      if (!run) return;
      const [p0, p1, kind] = [run.a, run.b, run.kind];
      const y0 = kind === 'land' ? -6 : kind === 'gate' ? Y + 60 : Y + 72;
      wallSegs.push([...p0, ...p1, y0, Y + WALL.h, kind === 'land' ? 1 : 0].map(r2));
      if (axis) {
        const [mn, mx] = segBox(p0, p1, WALL.t, y0, Y + WALL.h);
        P.solid('wall', mn, mx, {hidden: true});
        if (kind === 'land') { const [bn, bx] = segBox(p0, p1, WALL.base, Y - 4, Y + WALL.baseH); P.solid('wall', bn, bx, {hidden: true}); }
      }
      run = null;
    };
    for (let i = 0; i < n; i++) {
      const a = [lerp(s.a[0], s.b[0], i / n), lerp(s.a[1], s.b[1], i / n)];
      const b = [lerp(s.a[0], s.b[0], (i + 1) / n), lerp(s.a[1], s.b[1], (i + 1) / n)];
      const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      let wet = false;
      for (let q = 0; q <= 4; q++) for (const o of [-WALL.base / 2, 0, WALL.base / 2]) {
        const px = lerp(a[0], b[0], q / 4) + s.n[0] * o, pz = lerp(a[1], b[1], q / 4) + s.n[1] * o;
        if (cityGround(px, pz) < 1.5) wet = true; // the water itself: on the banks the wall stands
      }
      // Two road gates: the middle of the north and the south sides.
      const gate = (s.k === 2 || s.k === 6) && Math.abs(m[0] - WALL.cx) < 40;
      const kind = wet ? 'water' : gate ? 'gate' : 'land';
      if (!axis) {
        const y0 = kind === 'land' ? -6 : kind === 'gate' ? Y + 60 : Y + 72;
        const [mn, mx] = segBox(a, b, WALL.t, y0, Y + WALL.h);
        P.solid('wall', mn, mx, {hidden: true});
        if (kind === 'land') { const [bn, bx] = segBox(a, b, WALL.base, Y - 4, Y + WALL.baseH); P.solid('wall', bn, bx, {hidden: true}); }
        wallSegs.push([...a, ...b, y0, Y + WALL.h, kind === 'land' ? 1 : 0].map(r2));
      } else if (run && run.kind === kind) run.b = b;
      else { flushRun(); run = {a, b, kind}; }
      if (gate && !gates.some((g) => g.k === s.k)) gates.push({k: s.k, at: [WALL.cx, s.k === 2 ? WALL.cz + WALL.a : WALL.cz - WALL.a], n: s.n});
    }
    flushRun();
    // Buttress towers at the corner and every ~190 m along the side, not in the water.
    const nt = 7;
    for (let i = 0; i < nt; i++) {
      const c = [lerp(s.a[0], s.b[0], i / nt), lerp(s.a[1], s.b[1], i / nt)];
      if (cityGround(c[0], c[1]) < 1.5) continue;
      if ((s.k === 2 || s.k === 6) && Math.abs(c[0] - WALL.cx) < 70) continue;
      const ang = Math.atan2(s.b[1] - s.a[1], s.b[0] - s.a[0]);
      towers.push([r2(c[0]), r2(c[1]), r3(ang), i === 0 ? 1 : 0]);
      const w = i === 0 ? 46 : 36, hh = Y + WALL.h + (i === 0 ? 34 : 20);
      const [mn, mx] = segBox([c[0] - Math.cos(ang) * w / 2, c[1] - Math.sin(ang) * w / 2], [c[0] + Math.cos(ang) * w / 2, c[1] + Math.sin(ang) * w / 2], w, Y, hh);
      P.solid('wall', [mn[0], -6, mn[2]], mx, {hidden: true});
    }
  }

  // ================= the giant tower «Башня Каскад» =================
  // A monolith with four corner pylons taller than its shaft (the fortress
  // look of Lorville's tower, our own design): a podium, the shaft, an upper
  // shaft, the crown with its own pylons, a spire and a mast.
  const X = HQ.x, Z = HQ.z;
  const sq = (hw, y0, y1, style, id) => P.solid('tower', [X - hw, Y + y0, Z - hw], [X + hw, Y + y1, Z + hw], {style, ...(id ? {id} : {})});
  sq(150, 0, 60, 'hq_base', 'city_hq_podium');
  sq(92, 60, 560, 'hq', 'city_hq_shaft');
  sq(72, 560, 730, 'hq', 'city_hq_upper');
  sq(52, 730, 830, 'hq', 'city_hq_crown');
  sq(22, 830, 890, 'hqfin', 'city_hq_spire_base');
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const px = X + sx * 92, pz = Z + sz * 92;
    P.solid('tower', [px - 26, Y + 30, pz - 26], [px + 26, Y + 640, pz + 26], {style: 'hqfin'});
    P.solid('tower', [px - 18, Y + 640, pz - 18], [px + 18, Y + 668, pz + 18], {style: 'lv_dark'});
    const qx = X + sx * 56, qz = Z + sz * 56;
    P.solid('tower', [qx - 12, Y + 730, qz - 12], [qx + 12, Y + 862, qz + 12], {style: 'hqfin'});
  }
  for (const [nx, nz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const cxf = X + nx * 92, czf = Z + nz * 92, w = 8, d = 9;
    P.solid('tower', [Math.min(cxf, cxf + nx * d) - (nz ? w : 0), Y + 60, Math.min(czf, czf + nz * d) - (nx ? w : 0)], [Math.max(cxf, cxf + nx * d) + (nz ? w : 0), Y + 720, Math.max(czf, czf + nz * d) + (nx ? w : 0)], {style: 'hqfin'});
  }
  P.solid('mast', [X - 4, Y + 890, Z - 4], [X + 4, Y + 1010, Z + 4], {id: 'city_hq_spire', style: 'mast'});
  const hq = {x: X, z: Z, tiers: [[150, Y + 60], [92, Y + 560], [72, Y + 730], [52, Y + 830], [22, Y + 890]], pylons: [[92, Y + 668], [56, Y + 862]], spire: Y + 1010, sign: {y: Y + 785, h: 22}};

  // ================= the business district and the industrial blocks =================
  const strelkaZone = (x0, z0, x1, z1) => x1 > tipX - 30 && x0 < 340 && z1 > -125 && z0 < 125;
  const boulevard = (x0, z0, x1, z1) => x1 > -40 && x0 < HQ.x - 140 && z1 > -56 && z0 < 4;
  const hqZone = (x0, z0, x1, z1) => x1 > HQ.x - 175 && x0 < HQ.x + 175 && z1 > HQ.z - 175 && z0 < HQ.z + 175;
  const port = {x0: -1520, x1: -330, z0: 0, z1: 980};
  const portZone = (x0, z0, x1, z1) => x1 > port.x0 - 30 && x0 < port.x1 + 30 && z1 > port.z0 && z0 < port.z1 + 30;
  const flat = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x0, z1], [x1, z1], [(x0 + x1) / 2, (z0 + z1) / 2], [(x0 + x1) / 2, z0], [(x0 + x1) / 2, z1], [x0, (z0 + z1) / 2], [x1, (z0 + z1) / 2]].every(([x, z]) => cityGround(x, z) >= Y - 0.01);
  const wallBand = (x0, z0, x1, z1) => {
    const ds = [[x0, z0], [x1, z0], [x0, z1], [x1, z1]].map(([x, z]) => insideWall(x, z));
    return ds.some((d) => Math.abs(d) < 58) || (Math.min(...ds) < 0 && Math.max(...ds) > 0);
  };
  const hangarLane = (x0, z0, x1, z1) => x1 > -50 && x0 < 130 && z1 > 100 && z0 < 900;
  const padLane = (x0, z0, x1, z1) => x1 > -420 && x0 < 40 && z1 > -420 && z0 < 260;
  const steam = [], nav = [], cooling = [], tops = [];
  let nBuild = 0;

  // The business district round the tower: stepped towers on a jittered ring grid.
  for (let gz = -900; gz <= 900; gz += 96) for (let gx = HQ.x - 900; gx <= HQ.x + 900; gx += 96) {
    const x = gx + (rng() - 0.5) * 30, z = gz + (rng() - 0.5) * 30;
    const r = Math.hypot(x - HQ.x, z - HQ.z);
    if (r < 230 || r > 860) continue;
    const w = 30 + rng() * 26, d = 30 + rng() * 26;
    const x0 = x - w / 2, x1 = x + w / 2, z0 = z - d / 2, z1 = z + d / 2;
    if (!flat(x0 - 8, z0 - 8, x1 + 8, z1 + 8) || boulevard(x0, z0, x1, z1) || hqZone(x0, z0, x1, z1) || strelkaZone(x0, z0, x1, z1) || wallBand(x0, z0, x1, z1)) continue;
    if (insideWall(x, z) < 60) continue;
    if (rng() < 0.18) continue;
    const k = 1 - (r - 230) / 630;
    const h = (150 + 300 * k * k) * (0.65 + rng() * 0.55);
    const style = rng() < 0.55 ? 'lv_tower' : 'lv_tan';
    P.solid('podium', [x0 - 6, Y, z0 - 6], [x1 + 6, Y + 14, z1 + 6], {style: 'lv_block'});
    const h1 = h * (0.55 + rng() * 0.15);
    P.solid('tower', [x0, Y + 14, z0], [x1, Y + 14 + h1, z1], {style});
    const s2 = 0.72;
    P.solid('tower', [x - w * s2 / 2, Y + 14 + h1, z - d * s2 / 2], [x + w * s2 / 2, Y + 14 + h, z + d * s2 / 2], {style});
    P.solid('tower', [x - w * 0.4 / 2, Y + 14 + h, z - d * 0.4 / 2], [x + w * 0.4 / 2, Y + 24 + h, z + d * 0.4 / 2], {style: 'crown'});
    nav.push([x, Y + 26 + h, z, 0, rng()]);
    tops.push([x, z, w * s2, d * s2, Y + 14 + h - 2.5], [x, z, w, d, Y + 14 + h1 - 2.5]);
    nBuild++;
  }

  // Industrial and worker blocks on a street grid inside the wall, sparser
  // and lower outside it (within the built-up ellipse).
  const pitch = 116, street = 22;
  for (let gz = -3100; gz < 3100; gz += pitch) for (let gx = -3000; gx < 4800; gx += pitch) {
    const bx0 = gx + street / 2, bz0 = gz + street / 2, bx1 = gx + pitch - street / 2, bz1 = gz + pitch - street / 2;
    const cx = (bx0 + bx1) / 2, cz = (bz0 + bz1) / 2;
    const iw = insideWall(cx, cz);
    const e = Math.hypot((cx - 900) / 3800, cz / 3000);
    if (iw < 0 && e > 1) continue;
    if (Math.hypot(cx, cz) > FLAT_R - 300) continue;
    if (Math.hypot(cx - HQ.x, cz - HQ.z) < 880 && iw > 0) continue; // the business district
    if (!flat(bx0, bz0, bx1, bz1) || strelkaZone(bx0, bz0, bx1, bz1) || boulevard(bx0, bz0, bx1, bz1) || portZone(bx0, bz0, bx1, bz1) || wallBand(bx0, bz0, bx1, bz1)) continue;
    const outside = iw < 0;
    if (rng() > (outside ? lerp(0.85, 0.3, clamp((e - 0.3) / 0.7, 0, 1)) : 0.96)) continue;
    let cap = Infinity;
    if (hangarLane(bx0, bz0, bx1, bz1)) cap = 26;
    if (padLane(bx0, bz0, bx1, bz1)) cap = 34;
    const near = Math.exp(-((cx - HQ.x) ** 2 + (cz - HQ.z) ** 2) / 1800 ** 2);
    const scale = (outside ? 0.55 : 0.85 + 0.8 * near) * (0.7 + rng() * 0.6);
    const H1 = (z) => Math.min(cap, z);
    const t = outside ? (rng() < 0.55 ? 0.95 : rng()) : rng();
    if (outside && t >= 0.9) {
      // A long industrial hall with a saw-tooth of roof lights.
      const hh = Math.min(cap, 14 + rng() * 10);
      P.solid('block', [bx0, Y, bz0], [bx1, Y + hh, bz1], {style: rng() < 0.5 ? 'lv_tan' : 'lv_block'});
      for (let k = 0; k < 3; k++) P.solid('roofunit', [bx0 + 8, Y + hh, bz0 + 10 + k * 26], [bx1 - 8, Y + hh + 3, bz0 + 16 + k * 26], {style: 'lv_dark'});
    } else if (t < 0.38 || cap < 40) {
      // A stepped mass: a wide base, a set-back body, sometimes a third step.
      const hb = H1(10 + rng() * 12);
      P.solid('block', [bx0, Y, bz0], [bx1, Y + hb, bz1], {style: rng() < 0.5 ? 'lv_block' : 'lv_tan'});
      if (cap > 40) {
        const i1 = 8 + rng() * 10, i2 = 8 + rng() * 10;
        const h2 = hb + H1(20 + 60 * scale * rng() + 20 * scale);
        const st = rng() < 0.5 ? 'lv_dark' : 'lv_block';
        P.solid('block', [bx0 + i1, Y + hb, bz0 + i2], [bx1 - i2, Y + h2, bz1 - i1], {style: st});
        if (rng() < 0.45) {
          const h3 = h2 + 12 + rng() * 30 * scale;
          P.solid('block', [bx0 + i1 + 12, Y + h2, bz0 + i2 + 10], [bx1 - i2 - 14, Y + h3, bz1 - i1 - 10], {style: 'lv_tan'});
        }
        if (rng() < 0.5) {
          const rx = bx0 + i1 + 6 + rng() * 20, rz = bz0 + i2 + 6 + rng() * 20;
          P.solid('roofunit', [rx, Y + h2, rz], [rx + 10, Y + h2 + 5, rz + 7], {style: 'roofunit'});
        }
      }
    } else if (t < 0.6 && !outside) {
      // A worker hab slab on a podium, lit windows in rows.
      P.solid('podium', [bx0, Y, bz0], [bx1, Y + 12, bz1], {style: 'lv_block'});
      const alongX = rng() < 0.5;
      const hh = Math.min(cap, 60 + 110 * scale * (0.6 + rng() * 0.5));
      if (alongX) P.solid('block', [bx0 + 6, Y + 12, bz0 + 22], [bx1 - 6, Y + hh, bz1 - 22], {style: 'lv_hab'});
      else P.solid('block', [bx0 + 22, Y + 12, bz0 + 6], [bx1 - 22, Y + hh, bz1 - 6], {style: 'lv_hab'});
      if (hh > 90) nav.push([cx, Y + hh + 1.5, cz, 0, rng()]);
      tops.push([cx, cz, alongX ? bx1 - bx0 - 12 : bx1 - bx0 - 44, alongX ? bz1 - bz0 - 44 : bz1 - bz0 - 12, Y + hh - 2]);
    } else if (t < 0.78) {
      // A plant: a hall, one or two cooling towers, a stack with steam.
      P.solid('block', [bx0, Y, bz0], [bx0 + (bx1 - bx0) * 0.5, Y + 16, bz1], {style: 'lv_block'});
      const nc = rng() < 0.5 ? 1 : 2;
      for (let c = 0; c < nc; c++) {
        const ccx = bx0 + (bx1 - bx0) * (0.72 + (nc === 2 ? (c - 0.5) * 0.22 : 0)), ccz = bz0 + (bz1 - bz0) * (nc === 2 ? 0.3 + c * 0.4 : 0.5);
        const rad = nc === 2 ? 20 : 28, hh = Math.min(cap, (nc === 2 ? 52 : 70) * (outside ? 0.85 : 1));
        P.solid('cooling', [ccx - rad, Y, ccz - rad], [ccx + rad, Y + hh, ccz + rad], {style: 'cooling', shape: 'cooling'});
        cooling.push([ccx, ccz, rad, hh]);
        if (hh > 40) steam.push([r2(ccx), r2(Y + hh), r2(ccz), r2(rad * 0.55), 1]);
      }
      const sx = bx0 + 14, sz = bz0 + 14, sh = Math.min(cap, 90 + 50 * scale);
      P.solid('stack', [sx - 3, Y + 16, sz - 3], [sx + 3, Y + sh, sz + 3], {style: 'stack', shape: 'cyl_y'});
      steam.push([r2(sx), r2(Y + sh), r2(sz), 4, 0]);
      if (!outside) nav.push([sx, Y + sh + 1.5, sz, 0, rng()]);
    } else if (t < 0.88) {
      // Tanks and a pipe rack.
      for (let i = 0; i < 4; i++) {
        const tx = bx0 + 14 + (i % 2) * 34, tz = bz0 + 16 + Math.floor(i / 2) * 36;
        const th = Math.min(cap, 18 + rng() * 10);
        P.solid('tank', [tx - 11, Y, tz - 11], [tx + 11, Y + th, tz + 11], {style: 'lv_tank', shape: 'cyl_y'});
      }
      P.solid('pipe', [bx0, Y + 10, bz1 - 10], [bx1, Y + 13, bz1 - 7], {style: 'pipe', shape: 'cyl_x'});
      P.solid('pipe', [bx0, Y + 10, bz1 - 5], [bx1, Y + 12.4, bz1 - 2.6], {style: 'pipe', shape: 'cyl_x'});
    } else {
      // Two masses joined by a sky gantry.
      const hA = Math.min(cap, 30 + 50 * scale), hB = Math.min(cap, 24 + 40 * scale);
      const midx = (bx0 + bx1) / 2;
      P.solid('block', [bx0, Y, bz0], [midx - 10, Y + hA, bz1], {style: 'lv_dark'});
      P.solid('block', [midx + 10, Y, bz0], [bx1, Y + hB, bz1], {style: 'lv_block'});
      const gy = Math.min(hA, hB) - 10;
      if (gy > 12) P.solid('gantry', [midx - 10, Y + gy, (bz0 + bz1) / 2 - 4], [midx + 10, Y + gy + 5, (bz0 + bz1) / 2 + 4], {style: 'truss'});
    }
    nBuild++;
  }

  // The port: south bank of the main river below the confluence, outside the wall.
  const quayZ = (x) => {
    for (let z = 40; z < 600; z += 1) if (cityGround(x, z) > QUAY_LEVEL + 0.3) return z;
    return 600;
  };
  const cranes = [];
  for (let i = 0; i < 6; i++) {
    const cx = -480 - i * 170;
    const qz = Math.max(quayZ(cx - 12), quayZ(cx + 12)) + 3;
    const g = [cx - 9, qz, cx + 9, qz + 30];
    P.solid('crane', [g[0], Y, g[1]], [g[2], Y + 46, g[1] + 3], {id: `city_crane_${i + 1}_l1`});
    P.solid('crane', [g[0], Y, g[3] - 3], [g[2], Y + 46, g[3]], {id: `city_crane_${i + 1}_l2`});
    P.solid('crane', [g[0], Y + 46, g[1]], [g[2], Y + 54, g[3]], {id: `city_crane_${i + 1}_top`});
    P.solid('crane', [cx - 2.5, Y + 48, qz - 44], [cx + 2.5, Y + 52, qz], {id: `city_crane_${i + 1}_boom`});
    cranes.push({x: cx, z: qz});
  }
  for (let row = 0; row < 3; row++) for (let i = 0; i < 5; i++) {
    const x0 = -1480 + i * 220, z0 = 380 + row * 120;
    if (x0 + 180 > port.x1) continue;
    P.solid('warehouse', [x0, Y, z0], [x0 + 180, Y + 16 + (row === 1 ? 4 : 0), z0 + 64], {style: 'warehouse'});
  }
  for (let i = 0; i < 9; i++) for (let j = 0; j < 2; j++) {
    const x0 = -1470 + i * 122, z0 = quayZ(x0 + 50) + 52 + j * 40;
    if (x0 + 100 > port.x1 - 20) continue;
    const h = 2.6 * (2 + Math.floor(rng() * 3));
    P.solid('containers', [x0, Y, z0], [x0 + 100, Y + h, z0 + 26], {style: 'containers', seed: Math.floor(rng() * 1e6)});
  }

  // The ground curves away under the tangent frame: sink every box far from
  // the centre to the ground under it (the apartment's tower is near the
  // centre: less than 0.01 m).
  const drop = (x, z) => R_P + Y - Math.sqrt((R_P + Y) ** 2 - x * x - z * z);
  for (const so of P.solids) {
    const cx = (so.min[0] + so.max[0]) / 2, cz = (so.min[2] + so.max[2]) / 2;
    const d = drop(cx, cz);
    if (d < 0.05) continue;
    const far = Math.max(...[[so.min[0], so.min[2]], [so.max[0], so.min[2]], [so.min[0], so.max[2]], [so.max[0], so.max[2]]].map(([x, z]) => drop(x, z)));
    so.min[1] = r2(so.min[1] - d - (so.min[1] >= Y - 0.01 ? far - d + 0.2 : 0));
    so.max[1] = r2(so.max[1] - d);
  }

  // ================= life and light (drawn by the page) =================
  // Steam from street vents along the walk.
  for (const [x, z] of [[54, -44.6], [24, -15.4], [-8, -44.6], [112, -15.4], [160, -44.6]]) steam.push([x, Y + 0.2, z, 1.2, 2]);
  P.decor.push(
    {kind: 'wall', cx: WALL.cx, cz: WALL.cz, segs: wallSegs, towers, gates: gates.map((g) => ({at: g.at.map(r2), n: g.n.map(r3)})), h: Y + WALL.h, t: WALL.t, base: WALL.base, baseH: Y + WALL.baseH, y: Y},
    {kind: 'hq', ...hq},
    {kind: 'steam', list: steam},
    {kind: 'tops', list: tops.map((t) => t.map(r2))},
    {kind: 'navlights', list: nav.map((n) => n.map(r2))},
    {kind: 'metro', x0: METRO.x0, x1: METRO.x1, z: METRO.z, y: METRO.y, stations: [[-18, 44], [1040, 1100]]},
    {kind: 'traffic', lanes: [
      {c: [HQ.x, HQ.z], r: [520, 380], y: Y + 160, n: 14, v: 38},
      {c: [HQ.x, HQ.z], r: [760, 620], y: Y + 240, n: 18, v: -44},
      {c: [HQ.x - 200, -30], r: [1500, 160], y: Y + 95, n: 16, v: 34},
      {c: [500, 300], r: [1100, 700], y: Y + 300, n: 14, v: -50},
      {c: [-20, -30], r: [260, 140], y: Y + 70, n: 6, v: 22},
    ]},
    {kind: 'people', y: Y, stand: [
      [56, -40, 2.6], [57.2, -40.6, -0.4], [30, -18, 0.2], [14.6, -16.4, 3.1], [12, -16.2, 3.0], [-40, -44, 1.4], [100, -20, -1.6], [101, -21.2, 1.6],
      [-50, -24, 1.57], [-50, -22.6, 1.57], [-50, -32, 1.57], [-66, -16, 3.1], [-80, -30, 0.9], [-80, -31.4, -2.2], [-88, 0, 3.3], [-64, 4, 0], [-40, 8, -1.2],
      [-110, 20, 2.2], [-112, 22, -0.8], [140, -44, 0.5], [200, -20, 2.0], [-20, -90, 0.6],
    ], walk: [
      {a: [100, -42], b: [-26, -42], n: 3, v: 1.3}, {a: [-26, -18], b: [120, -18], n: 3, v: 1.4}, {a: [-34, -34], b: [-96, -14], n: 2, v: 1.2},
      {a: [-96, -8], b: [-34, -26], n: 2, v: 1.25}, {a: [300, -40], b: [130, -38], n: 2, v: 1.35}, {a: [130, -20], b: [310, -22], n: 2, v: 1.3},
    ]},
    {kind: 'billboards', list: [
      {id: 'hab7', pos: [T.x1 - 13, Y + 4.6, T.z1 + 0.06], facing: [0, 0, 1], w: 12, h: 2.2},
      {id: 'rings', pos: [30, Y + 22, -0.05], facing: [0, 0, -1], w: 24, h: 6},
      {id: 'water', pos: [-4, Y + 44, 7.95], facing: [0, 0, -1], w: 16, h: 8},
      {id: 'cascade', pos: [30, Y + 34, -47.95], facing: [0, 0, 1], w: 18, h: 6},
      {id: 'teasa', pos: [-29.9, Y + 15.5, -28], facing: [1, 0, 0], w: 30, h: 5},
      {id: 'vector', pos: [154, Y + 56, -61.95], facing: [0, 0, 1], w: 28, h: 9},
      {id: 'granit', pos: [263, Y + 80, -59.95], facing: [0, 0, 1], w: 30, h: 10},
      {id: 'shift', pos: [162, Y + 46, 13.95], facing: [0, 0, -1], w: 22, h: 8},
      {id: 'pad', pos: [-100.1, Y + 11.5, -13], facing: [-1, 0, 0], w: 18, h: 3},
      {id: 'gate3', pos: [-350 + WALL.t / 2 + 0.2, Y + 120, -380], facing: [1, 0, 0], w: 60, h: 12},
    ]},
    {kind: 'lamps', line: [[-24, -45.2], [108, -45.2]], step: 16, h: 7, style: 'lv'},
    {kind: 'lamps', line: [[-24, -14.8], [108, -14.8]], step: 16, h: 7, style: 'lv'},
    {kind: 'lamps', line: [[112, -46], [320, -46]], step: 18, h: 7, style: 'lv'},
    {kind: 'lamps', line: [[tipX + 4, -98.4], [SX1, -98.4]], step: 18, h: 5.5},
    {kind: 'lamps', line: [[tipX + 4, 98.4], [SX1, 98.4]], step: 18, h: 5.5, skip: [[-28, 30], [42, 102]]},
    {kind: 'lamps', line: [[pierX0 + 2, -38.4], [tipX, -38.4]], step: 16, h: 5.5},
    {kind: 'lamps', line: [[pierX0 + 2, 38.4], [tipX, 38.4]], step: 16, h: 5.5},
    {kind: 'lamps', line: [[TX0 + 6, -118.2], [TX1 - 4, -118.2]], step: 20, h: 4.5, y: 2},
    {kind: 'benches', points: [[40, -16.4], [46, -16.4], [-12, -44.2], [-6, -44.2]]},
    {kind: 'benches', y: 2, points: [[TX0 + 30, -112.6], [TX0 + 70, -112.6], [S0 + 40, -112.6], [S0 + 90, -112.6]]},
    {kind: 'seats', rect: [-92, -36, -80, -24], facing: [0, 0, 1], y: Y},
    {kind: 'seats', rect: [-92, 0, -80, 12], facing: [0, 0, 1], y: Y},
    {kind: 'bollards', y: Y, points: Array.from({length: 18}, (_, i) => [-108 + i * 4.5, 46])},
    {kind: 'bollards', y: Y, points: Array.from({length: 9}, (_, i) => [-160 + i * 5, -36])},
    {kind: 'vents', y: Y, list: [[54, -44.6], [24, -15.4], [-8, -44.6], [112, -15.4], [160, -44.6]]},
    {kind: 'markings', y: Y, list: [
      [pierX0 + 2, -37.5, tipX - 2, -37.2, 1], [pierX0 + 2, 37.2, tipX - 2, 37.5, 1], [pierX0 + 2, -37.5, pierX0 + 2.3, 37.5, 1],
      [-118, -4, -112, 4, 0], [-111, -4, -105, 4, 0], [-104, -4, -98, 4, 0],
      [-112, -22, -111.6, -8, 1], [-112, 8, -111.6, 22, 1],
      // The walking line down the boulevard (yellow), to the hall.
      [-28, -30.2, 76, -29.8, 1],
    ]},
    {kind: 'square', rect: [-30, -100, 340, 0]},
    {kind: 'promenade', rect: [tipX, 86, SX1, 100]},
    {kind: 'cranes', list: cranes},
    {kind: 'cooling', list: cooling.map((c) => c.map(r2))},
    {kind: 'hall', min: [H.x0, Y, H.z0], max: [H.x1, Y + H.h, H.z1], doors: {east: [hallEast.min[2], hallEast.max[2]], west: [hallWest.min[2], hallWest.max[2]]}},
    {kind: 'apartment', ...home},
    {kind: 'waysign', pos: [53, Y + 2.4, -41.5], facing: [0, 0, -1], stand: true, lines: [['→', 'Космопорт · Площадка 1 · 160 м'], ['→', 'Контракты · Терминал 1'], ['←', 'Метро · Башня Каскад']]},
    {kind: 'waysign', pos: [-3, Y + 2.4, -74], facing: [1, 0, 0], stand: true, lines: [['↓', 'Космопорт · Терминал 1'], ['↓', 'Площадка 1 · 150 м'], ['←', 'Ангары А1 А2']]},
    {kind: 'waysign', pos: [-36, Y + 3.2, -28], facing: [1, 0, 0], hang: true, lines: [['↑', 'Площадка 1 · выход к судам'], ['←', 'Доска контрактов']]},
  );
  console.error(`city: tip ${tipX}, ${quays.length} quays, ${nBuild} buildings, ${wallSegs.length} wall pieces, ${towers.length} wall towers, ${P.solids.length} solids`);
  return {P, spawn, walk, quays, tipX, oldSpawn, home};
}

// ---------- the main station ----------

/**
 * Berth Д1 of the main station, the showcase's one finished berth (stage 3,
 * 22.12; Alex: «станцию надо доделать нормально», a «вау-фактор»): the lit
 * approach corridor, the pad's pylons with floodlights, the control tower,
 * the freight lift's portal, the glass walkway to the apron, the gallery
 * window over the planet, the concourse door. Every mass is a solid (ships
 * and bodies collide with it), drawn by the page's dock.mjs (hidden here).
 * The decor entry carries what has no collision: the corridor, the crew,
 * the lamps. As in Star Citizen (Port Tressler, Everus Harbor): the
 * dispatcher gives the pad, its lights turn green, rings lead you in.
 */
function berthD1(P) {
  const S = (kind, id, a, b, extra = {}) => P.solid(kind, a, b, {id, hidden: true, ...extra});
  // The glass walkway: walls floor to ceiling and a glass roof (the floor is station_gangway).
  S('glass', 'station_d1_walk_glass_w', [-3.05, 0, -40], [-2.95, 3.4, -24]);
  S('glass', 'station_d1_walk_glass_e', [2.95, 0, -40], [3.05, 3.4, -24]);
  S('glass', 'station_d1_walk_roof', [-3.1, 3.4, -40], [3.1, 3.7, -24]);
  // The gallery: a glass bay off the apron's edge, over the gap between the apron and Д1.
  const G = {x0: 5, x1: 21, z0: -40, z1: -30, h: 4.2};
  S('deck', 'station_d1_gallery_deck', [G.x0, -0.8, G.z0], [G.x1, 0, G.z1]);
  P.floor('station_d1_gallery', G.x0, G.z0, G.x1, G.z1 - 0.1, 0);
  S('glass', 'station_d1_gallery_glass_s', [G.x0, 0, G.z1 - 0.1], [G.x1, G.h, G.z1]);
  S('glass', 'station_d1_gallery_glass_e', [G.x1 - 0.1, 0, G.z0], [G.x1, G.h, G.z1]);
  S('glass', 'station_d1_gallery_glass_w', [G.x0, 0, G.z0], [G.x0 + 0.1, G.h, G.z1]);
  S('glass', 'station_d1_gallery_roof', [G.x0, G.h, G.z0], [G.x1, G.h + 0.3, G.z1]);
  // A bench facing the window.
  S('prop', 'station_d1_gallery_bench', [11, 0, -36.2], [17, 0.45, -35.4]);
  // The canopy over the concourse door, and two lit fins framing it on the district's face.
  S('glass', 'station_d1_canopy', [-8, 4.6, -60], [8, 4.9, -51]);
  S('portal', 'station_d1_fin_w', [-9.4, 0, -60], [-8.6, 10, -59.2]);
  S('portal', 'station_d1_fin_e', [8.6, 0, -60], [9.4, 10, -59.2]);
  // Four pylons at the deck's corners: floodlights on the pad, the number on the tail pair.
  const pylons = [];
  for (const [n, x, z] of [['sw', -23.6, 22], ['se', 23.6, 22], ['nw', -23.6, -21.6], ['ne', 23.6, -21.6]]) {
    S('mast', `station_d1_pylon_${n}`, [x - 0.45, 0, z - 0.45], [x + 0.45, 18, z + 0.45]);
    pylons.push({id: n, pos: [x, 0, z], h: 18});
  }
  // Two box girders carry the platform from under the district: the pad on an arm.
  for (const [n, x] of [['w', -18], ['e', 18]]) P.solid('truss', [x - 1.1, -10.5, -60], [x + 1.1, -6, 24], {id: `station_d1_girder_${n}`, style: 'truss'});
  // The control tower off the platform's west edge: a stem, a glazed cab, a mast.
  const T = {x: -34, z: -16, y0: -24, cab: [17, 23.2], w: 14, d: 14};
  S('ctrl_tower', 'station_d1_tower_stem', [T.x - 2, T.y0, T.z - 2], [T.x + 2, T.cab[0], T.z + 2]);
  S('ctrl_tower', 'station_d1_tower_cab', [T.x - T.w / 2, T.cab[0], T.z - T.d / 2], [T.x + T.w / 2, T.cab[1], T.z + T.d / 2]);
  S('mast', 'station_d1_tower_mast', [T.x - 0.3, T.cab[1], T.z - 0.3], [T.x + 0.3, T.cab[1] + 9, T.z + 0.3]);
  S('deck', 'station_d1_tower_bridge', [-32, -0.5, -17.2], [-26, 0, -14.8]);
  // The freight lift's portal: two posts, a lit header, a back wall (the lift is station_cargo).
  S('lift_portal', 'station_d1_lift_post_n', [22.2, 0, 6.2], [22.8, 6.4, 6.8]);
  S('lift_portal', 'station_d1_lift_post_s', [22.2, 0, 13.2], [22.8, 6.4, 13.8]);
  S('lift_portal', 'station_d1_lift_header', [22.1, 5.6, 6.8], [22.9, 6.4, 13.2]);
  S('lift_portal', 'station_d1_lift_wall', [22.55, 0, 6.8], [22.75, 5.6, 13.2]);
  // A deck tug with two crates, parked by the lift.
  S('prop', 'station_d1_cart', [15.6, 0, 19.3], [19.8, 1.7, 21.1]);
  // The deck crew: a marshal with wands by the walkway, a loader at the lift, a mechanic at the tug.
  const crew = [
    {pos: [-9.5, 0, -18.5], facing: [0.35, 0, 0.94], pose: 'wands'},
    {pos: [12.4, 0, 15.4], facing: [0.2, 0, -0.98], pose: 'stand'},
    {pos: [19.2, 0, 17.8], facing: [-0.9, 0, 0.44], pose: 'tablet'},
    {pos: [-3.7, 0, -42.6], facing: [0.55, 0, 0.83], pose: 'stand'},
  ];
  crew.forEach((c, i) => S('crew', `station_d1_crew_${i + 1}`, [c.pos[0] - 0.3, 0, c.pos[2] - 0.3], [c.pos[0] + 0.3, 1.85, c.pos[2] + 0.3]));
  // The approach corridor: gates on the glide path from 1.3 km out down to the
  // point over the pad where the ship stops (0, 24, 0); the slope of the
  // route's approach (0, 120, 260). Not solids: ships fly through.
  const corridor = {from: [0, 24, 0], slope: 0.37, z0: 90, step: 80, n: 16, w: 44, h: 26};
  return {
    kind: 'dock', pad: 'station_pad_1', number: 'Д1',
    corridor, pylons,
    tower: {...T, crew: 3},
    gallery: G,
    walkway: {x0: -3, x1: 3, z0: -40, z1: -24, h: 3.4},
    canopy: {x0: -8, x1: 8, z0: -60, z1: -51, y: 4.6},
    lift: {x: 22.5, z0: 6.2, z1: 13.8, h: 6.4},
    cart: {min: [15.6, 0, 19.3], max: [19.8, 1.7, 21.1]},
    crew,
    names: {concourse: 'ВЕСТИБЮЛЬ · ПРИЧАЛ Д1', gallery: 'ГАЛЕРЕЯ Д1', lift: 'ГРУЗОВОЙ ЛИФТ · Д1', tower: 'ДИСПЕТЧЕРСКАЯ'},
  };
}

function buildStation(rng) {
  const P = new Place('station', 'Главная станция');
  // Д1: the open pad at the frame origin, on its own platform out over space.
  P.solid('deck', [-26, -3, -24], [26, 0, 26], {id: 'station_d1_deck'});
  P.pad('station_pad_1', [0, 0, 0], PAD, 'Д1', {number: 'Д1', open: true, dock: true});
  P.floor('station_d1_floor', -26, -24, 26, 26, 0);
  P.terminal('station_cargo', 'cargo', [18, 0, 10], [-1, 0, 0], 'Грузовой лифт · Д1', {platform: [8, 6]});
  // Gangway to the apron and the apron along the face of the cargo district.
  P.solid('deck', [-3, -1.5, -40], [3, 0, -24], {id: 'station_gangway', hidden: true});
  P.floor('station_gangway', -3, -40, 3, -24, 0);
  P.solid('deck', [-300, -3, -60], [300, 0, -40], {id: 'station_apron'});
  P.floor('station_apron', -300, -60, 300, -40, 0);
  const rail = (id, a, b) => P.solid('railing', a, b, {id});
  // The gangway's rails stay as colliders inside Д1's glass walkway; its handrail is drawn on the glass (dock.mjs).
  P.solid('railing', [-3, 0, -40], [-2.85, 1.1, -24], {id: 'station_rail_gw_w', hidden: true});
  P.solid('railing', [2.85, 0, -40], [3, 1.1, -24], {id: 'station_rail_gw_e', hidden: true});
  // D1 platform edge railings, open on the side of the gangway.
  rail('station_rail_d1_s', [-26, 0, 25.85], [26, 1.1, 26]);
  rail('station_rail_d1_w', [-26, 0, -24], [-25.85, 1.1, 26]);
  rail('station_rail_d1_e', [25.85, 0, -24], [26, 1.1, 26]);
  rail('station_rail_d1_n1', [-26, 0, -24], [-3, 1.1, -23.85]);
  rail('station_rail_d1_n2', [3, 0, -24], [26, 1.1, -23.85]);
  const dock = berthD1(P);

  // The cargo district: hangars, the common hall, the hab, storage and workshop.
  const H = [[1, -172], [2, -92], [3, 92], [4, 172]];
  const rooms = [];
  for (const [n, cx] of H) {
    const hr = hangarRooms(cx, 0, -100);
    rooms.push(hr.interior, hr.gate);
    P.room(`station_hangar_${n}`, 'hangar', hr.interior.min, hr.interior.max);
    // Side door from the hangar to the apron (people, 2 m).
    rooms.push({min: [cx - 24.5, 0, -61.6], max: [cx - 22.5, 2.6, -59.9]});
  }
  const hall = {min: [-20, 0, -90], max: [20, 4, -60]};
  const hallDoor = {min: [-1, 0, -61.6], max: [1, 2.6, -59.9]};
  const hallGlass = [{min: [-19, 0.8, -61.6], max: [-2, 3.6, -59.9]}, {min: [2, 0.8, -61.6], max: [19, 3.6, -59.9]}];
  const corridor = {min: [-1, 0, -140], max: [1, 3, -89.9]};
  const habR = {min: [-9, 0, -152], max: [9, 3.2, -140]};
  const storage = {min: [22, 0, -76], max: [42, 4, -60]};
  const storageDoor = {min: [20, 0, -70], max: [22, 2.6, -68]};
  const storageGate = {min: [30, 0, -61.6], max: [34, 4, -59.9]};
  const workshop = {min: [-46, 0, -78], max: [-22, 4, -60]};
  const workshopDoor = {min: [-22, 0, -70], max: [-20, 2.6, -68]};
  const workshopGate = {min: [-36, 0, -61.6], max: [-32, 4, -59.9]};
  rooms.push(hall, hallDoor, ...hallGlass, corridor, habR, storage, storageDoor, storageGate, workshop, workshopDoor, workshopGate);
  P.room('station_hall', 'hall', hall.min, hall.max, {name: 'Общий зал'});
  P.room('station_corridor', 'corridor', corridor.min, corridor.max);
  P.room('station_hab', 'hab', habR.min, habR.max, {name: 'Жильё персонала'});
  P.room('station_storage', 'storage', storage.min, storage.max, {name: 'Склад'});
  P.room('station_workshop', 'workshop', workshop.min, workshop.max, {name: 'Цех'});
  const block = {min: [-300, -14, -260], max: [300, 24, -60]};
  for (const b of carveBlock(block, rooms)) P.solid('district', b.min, b.max);
  for (const g of hallGlass) P.solid('glass', g.min, g.max);
  for (const r of [hall, corridor, habR, storage, workshop]) P.floor(null, r.min[0], r.min[2], r.max[0], r.max[2], 0);
  P.floor('station_hall_door', -1, -61.6, 1, -59.9, 0);
  for (const [n, cx] of H) {
    P.pad(`station_hangar_${n}_pad`, [cx, 0, -80], PAD, `Док Д${n + 1}`, {number: `Д${n + 1}`, hangar: `station_hangar_${n}`});
    hangarRecord(P, `station_hangar_${n}`, n, cx, 0, -100, {name: `Ангар Д${n + 1}`, label: `Д${n + 1}`, embedded: true});
    P.floor(null, cx - 26.5, -98.5, cx + 26.5, -60, 0);
    P.terminal(`station_cargo_h${n}`, 'cargo', [cx + 20.5, 0, -74], [-1, 0, 0], `Грузовой лифт · Д${n + 1}`, {platform: [6, 8]});
  }
  P.terminal('station_repair', 'repair', [-172 - 26.5 + 0.3, 1.3, -86], [1, 0, 0], 'Ремонт');
  // The contracts board stands where the glass walkway from Д1 comes onto the apron (showcase, 22.12).
  P.terminal('station_contracts', 'contracts', [-6, 1.3, -45], [0, 0, 1], 'Доска контрактов');
  P.terminal('station_shop', 'shop', [19.7, 1.2, -76], [-1, 0, 0], 'Магазин');
  P.terminal('station_rent', 'rent', [5, 1.3, -151.7], [0, 0, 1], 'Аренда');
  P.terminal('station_repair_shop', 'repair', [-34, 1.3, -77.7], [0, 0, 1], 'Цех ремонта');
  const spawn = [0, 1.8, -139];
  const walk = [[0, -139], [0, -60], [0, -40], [0, -24], [0, 0]];

  // The station-city: two long groups 6 km along x, 600 m clear between
  // them (cargo z −660…−60, civil z −1860…−1260), drawn as articulated
  // module groups in the EVE / Star Citizen manner: a spine tube with ribs,
  // pods with gaps between them, tank clusters, racks, docking arms; the
  // civil side is a row of lit hab towers round a stepped concourse with a
  // ring. Every visible mass is a solid (ships collide with them).
  const GROUPS = {cargo: [-660, -60], civil: [-1860, -1260]};
  const nav = [];      // [x, y, z, colour 0 red 1 green 2 white 3 amber, phase]
  const stencils = []; // big painted numbers on hulls
  const district = {x0: -360, x1: 360};
  // Cargo spine: a tube with warm ribs every 150 m.
  const CS = {y: 10, z: -370, r: 45};
  P.solid('spine', [-3000, CS.y - CS.r, CS.z - CS.r], [3000, CS.y + CS.r, CS.z + CS.r], {id: 'station_cargo_spine', style: 'hullg', shape: 'cyl_x'});
  for (let x = -2925; x < 3000; x += 150) {
    if (x > district.x0 && x < district.x1) continue;
    P.solid('rib', [x - 4, CS.y - CS.r - 7, CS.z - CS.r - 7], [x + 4, CS.y + CS.r + 7, CS.z + CS.r + 7], {style: 'rib', shape: 'cyl_x'});
  }
  for (const sx of [-1, 1]) {
    // End caps of the spine and its lights.
    P.solid('rib', [sx * 3000 - (sx > 0 ? 0 : 24), CS.y - CS.r - 12, CS.z - CS.r - 12], [sx * 3000 + (sx > 0 ? 24 : 0), CS.y + CS.r + 12, CS.z + CS.r + 12], {style: 'hullw', shape: 'cyl_x'});
    nav.push([sx * 3026, CS.y, CS.z, sx < 0 ? 0 : 1, 0]);
  }
  // Pods on both sides of the spine, with gaps that show the spine and the sky.
  let x = -2980, pi = 0;
  const armXs = [];
  while (x < 2980) {
    const len = 120 + Math.floor(rng() * 4) * 30;
    const x0 = x, x1 = Math.min(2980, x + len);
    x = x1 + 45 + Math.floor(rng() * 3) * 25;
    if (x1 - x0 < 80) continue;
    if (x1 > district.x0 && x0 < district.x1) continue;
    pi++;
    for (const side of [1, -1]) {
      const kind = rng();
      if (kind < 0.12) continue;
      // South pods face the arms and the approach; north pods sit behind the spine.
      const z0 = side > 0 ? CS.z + CS.r + 8 : -640 + rng() * 30;
      const z1 = side > 0 ? -110 - rng() * 50 : CS.z - CS.r - 8;
      const yb = -45 - rng() * 30, yt = 40 + rng() * 60;
      if (kind < 0.34) {
        // A tank cluster: three tanks along x on a cradle.
        const zc = (z0 + z1) / 2, dz = (z1 - z0) / 3;
        for (let k = 0; k < 3; k++) {
          const zz = z0 + dz * (k + 0.5), rr = Math.min(dz * 0.46, 34);
          const yc = (yb + yt) / 2 + (k === 1 ? 14 : -6);
          P.solid('tank', [x0 + 8, yc - rr, zz - rr], [x1 - 8, yc + rr, zz + rr], {style: 'tank', shape: 'cyl_x'});
        }
        P.solid('frame', [x0, yb, zc - 4], [x0 + 8, yt, zc + 4], {style: 'hullw'});
        P.solid('frame', [x1 - 8, yb, zc - 4], [x1, yt, zc + 4], {style: 'hullw'});
        P.solid('frame', [x0, (yb + yt) / 2 - 3, z0], [x1, (yb + yt) / 2 + 3, z1], {style: 'truss'});
      } else {
        // A hull pod: graphite with window rows, warm end caps and ribs.
        P.solid('module', [x0 + 6, yb, z0], [x1 - 6, yt, z1], {id: `station_cargo_m${pi}${side > 0 ? 's' : 'n'}`, style: 'hullg'});
        P.solid('rib', [x0, yb - 4, z0 - 4], [x0 + 8, yt + 4, z1 + 4], {style: 'hullw'});
        P.solid('rib', [x1 - 8, yb - 4, z0 - 4], [x1, yt + 4, z1 + 4], {style: 'hullw'});
        for (let rx = x0 + 40; rx < x1 - 30; rx += 36) P.solid('rib', [rx - 1.5, yb - 1.5, z0 - 1.5], [rx + 1.5, yt + 1.5, z1 + 1.5], {style: 'rib'});
        // Roof equipment: radiators and boxes.
        const nEq = 1 + Math.floor(rng() * 3);
        for (let k = 0; k < nEq; k++) {
          const ex = x0 + 20 + rng() * (x1 - x0 - 60), ew = 14 + rng() * 24, ez = z0 + 10 + rng() * (z1 - z0 - 50), ed = 12 + rng() * 26;
          if (rng() < 0.5) P.solid('radiator', [ex, yt, ez], [ex + ew, yt + 30 + rng() * 30, ez + 2], {style: 'radiator'});
          else P.solid('box', [ex, yt, ez], [ex + ew, yt + 6 + rng() * 14, ez + ed], {style: 'hullw'});
        }
        // Container racks on some roofs (the cargo colour).
        if (kind > 0.72 && x1 - x0 > 110) P.solid('rack', [x0 + 14, yt, z0 + 12], [x1 - 14, yt + 13, z1 - 12], {style: 'containers', seed: Math.floor(rng() * 1e6)});
        if (side > 0) stencils.push({text: String(pi).padStart(2, '0'), pos: [(x0 + x1) / 2, (yb + yt) / 2 + 8, z1], facing: [0, 0, 1], h: Math.min(34, (yt - yb) * 0.45)});
      }
      // A connector to the spine.
      if (side > 0) P.solid('box', [(x0 + x1) / 2 - 14, CS.y - 14, CS.z + CS.r - 2], [(x0 + x1) / 2 + 14, CS.y + 14, z0 + 1], {style: 'hullw'});
      else P.solid('box', [(x0 + x1) / 2 - 14, CS.y - 14, z1 - 1], [(x0 + x1) / 2 + 14, CS.y + 14, CS.z - CS.r + 2], {style: 'hullw'});
      if (side > 0 && Math.abs((x0 + x1) / 2) > 600) armXs.push([(x0 + x1) / 2, z1]);
    }
  }
  // Docking arms off the south pods: a truss out to z 170, a lit head with
  // red and green lights at its corners and a painted number.
  const arms = armXs.filter((_, i) => i % 2 === 0).slice(0, 10);
  arms.forEach(([ax, zf], i) => {
    P.solid('arm', [ax - 6, 8, zf - 2], [ax + 6, 20, 152], {style: 'arm'});
    P.solid('arm', [ax - 22, 2, 150], [ax + 22, 30, 172], {style: 'arm_head'});
    P.solid('arm', [ax - 9, 30, 154], [ax + 9, 38, 168], {style: 'hullw'});
    nav.push([ax - 23, 31, 172, 0, i * 0.13], [ax + 23, 31, 172, 1, i * 0.13]);
    stencils.push({text: `Р-${i + 1}`, pos: [ax, 16, 172], facing: [0, 0, 1], h: 18});
  });
  // The block behind the district carries the station's name; masts on it.
  P.solid('module', [-330, 24, -270], [330, 150, -100], {id: 'station_district_tower', style: 'hullg'});
  P.solid('box', [-340, 150, -280], [340, 158, -90], {style: 'hullw'});
  for (const mx of [-300, -120, 120, 300]) {
    P.solid('mast', [mx - 1.5, 158, -190], [mx + 1.5, 230 + (Math.abs(mx) < 200 ? 50 : 0), -187], {style: 'mast'});
    nav.push([mx, 232 + (Math.abs(mx) < 200 ? 50 : 0), -188.5, 0, mx * 0.001]);
  }
  // Civil group: a spine, hab towers with lit windows on both sides,
  // set-backs and masts with aviation lights, a stepped concourse with a ring.
  const VS = {y: 70, z: -1560, r: 60};
  P.solid('spine', [-3000, VS.y - VS.r, VS.z - VS.r], [3000, VS.y + VS.r, VS.z + VS.r], {id: 'station_civil_spine', style: 'hullg', shape: 'cyl_x'});
  for (let x2 = -2940; x2 < 3000; x2 += 120) {
    if (Math.abs(x2) < 300) continue;
    P.solid('rib', [x2 - 4, VS.y - VS.r - 7, VS.z - VS.r - 7], [x2 + 4, VS.y + VS.r + 7, VS.z + VS.r + 7], {style: 'rib', shape: 'cyl_x'});
  }
  for (const sx of [-1, 1]) {
    P.solid('rib', [sx * 3000 - (sx > 0 ? 0 : 24), VS.y - VS.r - 12, VS.z - VS.r - 12], [sx * 3000 + (sx > 0 ? 24 : 0), VS.y + VS.r + 12, VS.z + VS.r + 12], {style: 'hullw', shape: 'cyl_x'});
    nav.push([sx * 3026, VS.y, VS.z, sx < 0 ? 0 : 1, 0.5]);
  }
  x = -2960;
  let ci = 0;
  while (x < 2960) {
    const w = 60 + Math.floor(rng() * 4) * 15;
    const x0 = x, x1 = Math.min(2960, x + w);
    x = x1 + 40 + Math.floor(rng() * 4) * 20;
    if (x1 > -310 && x0 < 310) continue;
    for (const side of [1, -1]) {
      if (rng() < 0.15) continue;
      ci++;
      const z0 = side > 0 ? VS.z + VS.r + 6 : -1860 + rng() * 40;
      const z1 = side > 0 ? -1260 - rng() * 50 : VS.z - VS.r - 6;
      const yb = -40 - rng() * 70, yt = 160 + rng() * 200;
      P.solid('module', [x0, yb, z0], [x1, yt, z1], {id: `station_civil_m${ci}`, style: 'habt'});
      // Set-back top and a crown.
      const s = 0.18 + rng() * 0.12;
      const zm = (z0 + z1) / 2, hd = (z1 - z0) * (0.5 - s);
      const t2 = yt + 30 + rng() * 60;
      P.solid('module', [x0 + 8, yt, zm - hd], [x1 - 8, t2, zm + hd], {style: 'habt'});
      P.solid('box', [x0 + 4, t2, zm - hd - 4], [x1 - 4, t2 + 6, zm + hd + 4], {style: 'hullw'});
      // Warm floor bands every 60 m on the tower.
      for (let by = yb + 60; by < yt - 10; by += 60) P.solid('rib', [x0 - 1.2, by, z0 - 1.2], [x1 + 1.2, by + 3, z1 + 1.2], {style: 'rib'});
      if (rng() < 0.6) {
        const mh = 40 + rng() * 60;
        P.solid('mast', [(x0 + x1) / 2 - 1.2, t2 + 6, zm - 1.2], [(x0 + x1) / 2 + 1.2, t2 + 6 + mh, zm + 1.2], {style: 'mast'});
        nav.push([(x0 + x1) / 2, t2 + 8 + mh, zm, 0, rng()]);
      }
    }
  }
  // The concourse: stepped, lit glass bands, the station's tallest point.
  P.solid('module', [-260, -80, -1880], [260, 200, -1262], {id: 'station_concourse', style: 'civil_core'});
  P.solid('module', [-190, 200, -1800], [190, 300, -1340], {style: 'habt'});
  P.solid('rib', [-196, 198, -1806], [196, 204, -1334], {style: 'rib'});
  P.solid('module', [-110, 300, -1680], [110, 360, -1460], {style: 'civil_core'});
  P.solid('box', [-116, 360, -1686], [116, 368, -1454], {style: 'hullw'});
  P.solid('mast', [-2, 368, -1572], [2, 470, -1568], {style: 'mast'});
  nav.push([0, 474, -1570, 2, 0]);
  // The ring round the concourse, 600 m radius, axis along x; its tube is
  // drawn as a torus, the solids are its chords.
  const RING = {y: 150, z: -1570, R: 600, r: 30};
  for (let k = 0; k < 40; k++) {
    const a0 = k / 40 * Math.PI * 2, a1 = (k + 1) / 40 * Math.PI * 2;
    const y0 = RING.y + RING.R * Math.cos(a0), z0 = RING.z + RING.R * Math.sin(a0);
    const y1 = RING.y + RING.R * Math.cos(a1), z1 = RING.z + RING.R * Math.sin(a1);
    P.solid('ring', [-RING.r, Math.min(y0, y1) - RING.r, Math.min(z0, z1) - RING.r], [RING.r, Math.max(y0, y1) + RING.r, Math.max(z0, z1) + RING.r], {style: 'ring'});
  }
  for (const [dy, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const inner = dy > 0 ? [360, 0] : dy < 0 ? [-80, 0] : dz > 0 ? [0, -1262] : [0, -1880];
    const a = [-8, dy ? inner[0] : RING.y - 8, dz ? inner[1] : RING.z - 8];
    const b = [8, dy ? RING.y + dy * (RING.R - RING.r + 2) : RING.y + 8, dz ? RING.z + dz * (RING.R - RING.r + 2) : RING.z + 8];
    P.solid('spoke', a, b, {style: 'hullw'});
  }
  for (let k = 0; k < 8; k++) {
    const a = k / 8 * Math.PI * 2;
    nav.push([0, RING.y + (RING.R + RING.r + 2) * Math.cos(a), RING.z + (RING.R + RING.r + 2) * Math.sin(a), 2, k / 8]);
  }
  // Cross bridges over the gap: lit tubes between the groups.
  for (const bx of [-2200, -900, 900, 2200]) {
    P.solid('bridge', [bx - 12, 64, -1262], [bx + 12, 88, -658], {style: 'bridge'});
    P.solid('rib', [bx - 16, 58, -1000], [bx + 16, 94, -990], {style: 'hullw'});
    P.solid('rib', [bx - 16, 58, -930], [bx + 16, 94, -920], {style: 'hullw'});
  }
  // End trusses tie the groups together; masts with strobes at both ends.
  for (const sx of [-1, 1]) {
    const xm = sx * 3030;
    P.solid('truss', [xm - 8, -4, -1500], [xm + 8, 24, -330], {style: 'truss'});
    P.solid('mast', [xm - 10, -220, -970], [xm + 10, 640, -950], {style: 'truss'});
    nav.push([xm, 646, -960, 2, sx > 0 ? 0.5 : 0], [xm, -226, -960, 2, sx > 0 ? 0 : 0.5]);
  }
  P.decor.push(
    {kind: 'groups', cargo: GROUPS.cargo, civil: GROUPS.civil, x: [-3000, 3000]},
    {kind: 'ring', axis: 'x', center: [0, RING.y, RING.z], R: RING.R, r: RING.r},
    {kind: 'navlights', list: nav.map((n) => n.map(r2))},
    {kind: 'stencils', list: stencils.map((s) => ({...s, pos: v2(s.pos), h: r2(s.h)}))},
    {kind: 'lamps', line: [[-298, -41.5], [298, -41.5]], step: 24, h: 4.5, skip: [[-187, -157], [-107, -77], [-4, 4], [77, 107], [157, 187]]},
    // Raised above the district's cornice so it reads whole from Д1 (showcase, 22.12).
    {kind: 'sign', pos: [0, 52, -99.8], facing: [0, 0, 1], text: 'КАСКАД · ГРУЗОВОЙ РАЙОН', w: 220, h: 18, big: true},
    {kind: 'seats', rect: [-17, -84, -9, -68], y: 0, facing: [0, 0, 1]},
    {kind: 'waysign', pos: [0, 3.15, -72], facing: [0, 0, -1], hang: true, lines: [['↑', 'Д1 · 72 м'], ['→', 'Д2 Д3 · цех'], ['←', 'Д4 Д5 · склад']]},
    {kind: 'waysign', pos: [-0.98, 2.1, -134], facing: [1, 0, 0], lines: [['↑', 'Зал · Д1 · 140 м']]},
    {kind: 'waysign', pos: [3.9, 2.3, -43.2], facing: [0, 0, 1], stand: true, lines: [['↑', 'Вестибюль · Общий зал'], ['→', 'Галерея · вид на планету'], ['←', 'Д2 Д3 · цех · ремонт']]},
    dock,
  );
  console.error(`station: ${P.solids.length} solids`);
  return {P, spawn, walk};
}

// ---------- the belt station ----------

function buildBelt(rng) {
  const P = new Place('belt_station', 'Поясная станция');
  // One long hull, 950 × 300 m. Working level y = 0; hangars along its +z face.
  const hull = {min: [-475, -110, -150], max: [475, 30, 150]};
  const B = [[1, -380], [2, -310], [3, -240]];
  const rooms = [];
  for (const [n, cx] of B) {
    const hr = hangarRooms(cx, 0, 110);
    rooms.push(hr.interior, hr.gate);
    P.room(`belt_hangar_${n}`, 'hangar', hr.interior.min, hr.interior.max);
  }
  const intake = {min: [-476, -40, -110], max: [-420, 40, 60]};
  const hall = {min: [-418, 0, 40], max: [-378, 4, 70]};
  const hallWindow = {min: [-420.01, 1, 44], max: [-418, 3.6, 66]};
  const habR = {min: [-407, 0, 14], max: [-389, 3.2, 26]};
  const c1 = {min: [-399, 0, 25.9], max: [-397, 3, 40.1]};
  const c2 = {min: [-399, 0, 69.9], max: [-397, 3, 111.6]};
  const refinery = {min: [-376, 0, 40], max: [-352, 5, 58]};
  const refDoor = {min: [-378.1, 0, 47], max: [-375.9, 2.6, 49]};
  const workshop = {min: [-376, 0, 61], max: [-352, 4, 79]};
  const wDoor = {min: [-378.1, 0, 64], max: [-375.9, 2.6, 66]};
  const refView = {min: [-376, 0, 58], max: [-352, 5, 58.01]};
  rooms.push(intake, hall, habR, c1, c2, refinery, refDoor, workshop, wDoor, hallWindow);
  P.room('belt_hall', 'hall', hall.min, hall.max, {name: 'Зал'});
  P.room('belt_hab', 'hab', habR.min, habR.max, {name: 'Жильё'});
  P.room('belt_refinery_hall', 'refinery', refinery.min, refinery.max, {name: 'Переработка'});
  P.room('belt_workshop', 'workshop', workshop.min, workshop.max, {name: 'Мастерская'});
  P.room('belt_intake', 'intake', intake.min, intake.max, {name: 'Приёмка льда'});
  for (const b of carveBlock(hull, rooms)) P.solid('hull', b.min, b.max, {style: 'belt'});
  void refView;
  P.solid('glass', hallWindow.min, hallWindow.max);
  for (const r of [hall, habR, c1, c2, refinery, workshop]) P.floor(null, r.min[0], r.min[2], r.max[0], r.max[2], 0);
  P.floor(null, refDoor.min[0], refDoor.min[2], refDoor.max[0], refDoor.max[2], 0);
  P.floor(null, wDoor.min[0], wDoor.min[2], wDoor.max[0], wDoor.max[2], 0);
  for (const [n, cx] of B) {
    P.pad(`belt_pad_${n}`, [cx, 0, 131], PAD, `Ангар ${n}`, {number: String(n), hangar: `belt_hangar_${n}`});
    hangarRecord(P, `belt_hangar_${n}`, n, cx, 0, 110, {name: `Ангар ${n}`, label: String(n), embedded: true});
    P.floor(null, cx - 26.5, 111.5, cx + 26.5, 150, 0);
    P.terminal(n === 1 ? 'belt_cargo' : `belt_cargo_h${n}`, 'cargo', [cx + 20.5, 0, 124], [-1, 0, 0], `Грузовой лифт · Ангар ${n}`, {platform: [6, 8]});
  }
  P.terminal('belt_contracts', 'contracts', [-406, 1.3, 69.7], [0, 0, -1], 'Доска контрактов');
  P.terminal('belt_shop', 'shop', [-378.3, 1.2, 56], [-1, 0, 0], 'Магазин');
  P.terminal('belt_refinery', 'refinery', [-364, 1.3, 40.3], [0, 0, 1], 'Переработка');
  P.terminal('belt_bench', 'bench', [-364, 1.1, 78.7], [0, 0, -1], 'Верстак');
  P.terminal('belt_repair', 'repair', [-380 - 26.5 + 0.3, 1.3, 120], [1, 0, 0], 'Ремонт');
  P.terminal('belt_rent', 'rent', [-392, 1.3, 14.3], [0, 0, 1], 'Аренда');
  const spawn = [-398, 1.8, 27];
  const walk = [[-398, 27], [-398, 70], [-398, 111.5], [-380, 131]];
  // Refinery towers and ice tanks on top and along the sides: the silhouette
  // of a works, unlike the main station's two long bars.
  const towers = [];
  for (const [tx, tz, r, h] of [[20, -30, 26, 190], [90, 40, 22, 150], [160, -45, 30, 230], [230, 35, 24, 170], [300, -30, 20, 140], [360, 45, 16, 110]]) {
    P.solid('tower', [tx - r, 30, tz - r], [tx + r, 30 + h, tz + r], {shape: 'cyl_y', style: 'refinery'});
    towers.push([tx, tz, r, h]);
  }
  // Flare stacks.
  for (const [tx, tz] of [[420, -100], [440, 100]]) P.solid('tower', [tx - 4, 30, tz - 4], [tx + 4, 290, tz + 4], {shape: 'cyl_y', style: 'mast'});
  // Pipe racks between the towers.
  P.solid('pipes', [-60, 30, -82], [400, 48, -72], {style: 'conveyor'});
  P.solid('pipes', [-60, 30, 72], [400, 48, 82], {style: 'conveyor'});
  for (let i = 0; i < 8; i++) {
    const cx = -300 + i * 92, r = 38;
    P.solid('tank', [cx - r, -30 - r, -150 - 2 * r - 10], [cx + r, -30 + r, -160], {shape: 'sphere', style: 'ice'});
  }
  P.solid('tank', [-260, 30, -60], [-60, 80, -10], {shape: 'cyl_x', style: 'ice'});
  P.solid('tank', [-260, 30, 10], [-60, 80, 60], {shape: 'cyl_x', style: 'ice'});
  // Radiators at the east end, a conveyor from the intake up to the towers, a comms mast.
  for (let i = 0; i < 5; i++) P.solid('radiator', [400 + i * 16, 30, -150], [402 + i * 16, 170, 150], {style: 'radiator'});
  P.solid('conveyor', [-440, 30, -8], [0, 48, 8], {style: 'conveyor'});
  P.solid('conveyor', [-470, -40, -12], [-430, 70, 12], {style: 'conveyor'});
  P.solid('mast', [466, 30, -4], [474, 300, 4], {style: 'mast'});
  P.decor.push(
    {kind: 'ice_chunks', rect: [-470, -110, -420, 60], y: -40, n: 60},
    {kind: 'sign', pos: [-310, 20, 150.05], facing: [0, 0, 1], text: 'ПОЯСНАЯ · ЛЁД И ВОДА', w: 120, h: 9, big: true},
    {kind: 'waysign', pos: [-398.98, 2.1, 33], facing: [1, 0, 0], lines: [['↑', 'Зал · Ангар 1 · 110 м']]},
    {kind: 'seats', rect: [-414, 46, -406, 62], y: 0, facing: [-1, 0, 0]},
    {kind: 'waysign', pos: [-410, 2.4, 69.85], facing: [0, 0, -1], lines: [['↑', 'Ангары 1–3'], ['←', 'Переработка · верстак']]},
  );
  console.error(`belt: ${P.solids.length} solids`);
  return {P, spawn, walk, towers};
}

// ---------- the moon settlement ----------

function buildSettlement(rng) {
  const P = new Place('settlement', 'Поселение «Купол»');
  const DOME = {a: 400, h: 140};
  const rho = (DOME.a * DOME.a + DOME.h * DOME.h) / (2 * DOME.h);
  const cy = DOME.h - rho;
  // The dome shell as merged voxels, open where the gallery passes.
  const vox = 20;
  const opening = {min: [-12, -1, 360], max: [12, 14, 420]};
  for (let y = 0; y < DOME.h + vox; y += vox) {
    for (let z = -DOME.a - vox; z < DOME.a + vox; z += vox) {
      let run = null;
      const flush = () => { if (run) { P.solid('dome', [run[0], y, z], [run[1], y + vox, z + vox], {style: 'dome'}); run = null; } };
      for (let x = -DOME.a - vox; x < DOME.a + vox; x += vox) {
        const c = [x + vox / 2, y + vox / 2, z + vox / 2];
        const d = Math.hypot(c[0], c[1] - cy, c[2]);
        const hitOpen = x + vox > opening.min[0] && x < opening.max[0] && z + vox > opening.min[2] && z < opening.max[2] && y < opening.max[1];
        if (d > rho - 16 && d < rho + 4 && !hitOpen) { if (run && run[1] === x) run[1] = x + vox; else { flush(); run = [x, x + vox]; } } else flush();
      }
      flush();
    }
  }
  // The airlock building filling the shell opening around the gallery.
  P.solid('airlock', [-22, 0, 356], [-2, 12, 404], {style: 'airlock'});
  P.solid('airlock', [2, 0, 356], [22, 12, 404], {style: 'airlock'});
  P.solid('airlock', [-2, 3.2, 356], [2, 12, 404], {style: 'airlock'});
  // The town inside: hab, processing, greenhouse, plaza.
  P.solid('hab', [-20, 0, 290], [20, 16, 310], {id: 'settlement_hab', style: 'res'});
  P.solid('block', [-120, 0, 200], [-50, 24, 260], {style: 'office'});
  P.solid('block', [50, 0, 210], [130, 18, 270], {style: 'res'});
  P.solid('block', [-60, 0, 80], [60, 30, 150], {style: 'office'});
  for (let i = 0; i < 4; i++) P.solid('greenhouse', [-230 + i * 34, 0, -140], [-204 + i * 34, 10, 20], {style: 'greenhouse'});
  for (const [tx, tz, r, h] of [[160, -60, 18, 70], [210, 10, 14, 60], [150, 60, 12, 55], [-160, 120, 14, 50]]) {
    P.solid('tower', [tx - r, 0, tz - r], [tx + r, h, tz + r], {shape: 'cyl_y', style: 'refinery'});
  }
  P.solid('block', [-60, 0, -260], [80, 20, -180], {style: 'warehouse'});
  P.floor('settlement_town', -380, -380, 380, 380, 0);
  P.terminal('settlement_contracts', 'contracts', [-4, 1.3, 345], [1, 0, 0], 'Доска контрактов', {stand: true});
  P.terminal('settlement_shop', 'shop', [12, 1.2, 310.2], [0, 0, 1], 'Магазин');
  P.terminal('settlement_rent', 'rent', [-3.5, 1.3, 310.2], [0, 0, 1], 'Аренда');
  // Outside: two hangars and the service block between them at the dome's foot.
  const zb = 402;
  const S = [[1, -62], [2, 62]];
  const rooms = [];
  for (const [n, cx] of S) {
    const hr = hangarRooms(cx, 0, zb);
    rooms.push(hr.interior, hr.gate);
    P.room(`settlement_hangar_${n}`, 'hangar', hr.interior.min, hr.interior.max);
  }
  const corridor = {min: [-2, 0, 401.9], max: [2, 3.2, 442.1]};
  const cross = {min: [-36, 0, 428], max: [36, 4, 432]};
  const refinery = {min: [-28, 0, 404], max: [-4, 5, 424]};
  const workshop = {min: [4, 0, 404], max: [28, 4, 424]};
  const rDoor = {min: [-4.1, 0, 413], max: [-1.9, 2.6, 415]};
  const wDoor = {min: [1.9, 0, 413], max: [4.1, 2.6, 415]};
  rooms.push(corridor, cross, refinery, workshop, rDoor, wDoor);
  P.room('settlement_refinery_hall', 'refinery', refinery.min, refinery.max, {name: 'Переработка руды и льда'});
  P.room('settlement_workshop', 'workshop', workshop.min, workshop.max, {name: 'Мастерская'});
  const blk = {min: [-90, 0, zb], max: [90, 18, zb + 40]};
  for (const b of carveBlock(blk, rooms)) P.solid('service', b.min, b.max, {style: 'service'});
  for (const r of [corridor, cross, refinery, workshop, rDoor, wDoor]) P.floor(null, r.min[0], r.min[2], r.max[0], r.max[2], 0);
  for (const [n, cx] of S) {
    // A vaulted roof over each hangar: lunar hangars read from the air.
    P.solid('vault', [cx - 28, 18, zb], [cx + 28, 30, zb + 40], {shape: 'vault_z', style: 'service', id: `settlement_hangar_${n}_vault`});
    P.room(`settlement_hangar_${n}_rec`, 'hangar_rec', [cx - 28, 0, zb], [cx + 28, 16, zb + 40]);
    hangarRecord(P, `settlement_hangar_${n}`, n, cx, 0, zb, {name: `Ангар А${n}`, label: `А${n}`, embedded: true});
    P.floor(null, cx - 26.5, zb + 1.5, cx + 26.5, zb + 40, 0);
  }
  P.terminal('settlement_refinery', 'refinery', [-16, 1.3, 404.3], [0, 0, 1], 'Переработка');
  P.terminal('settlement_bench', 'bench', [16, 1.1, 404.3], [0, 0, 1], 'Верстак');
  P.terminal('settlement_repair', 'repair', [-62 - 26.5 + 0.3, 1.3, zb + 16], [1, 0, 0], 'Ремонт');
  // The landing field.
  P.pad('settlement_pad_1', [0, 0, 470], PAD, 'Площадка 1', {number: '1', open: true});
  for (const [n, cx] of S) P.pad(`settlement_hangar_${n}_pad`, [cx, 0, zb + 21], PAD, `Ангар А${n}`, {number: `А${n}`, hangar: `settlement_hangar_${n}`});
  P.terminal('settlement_cargo', 'cargo', [18, 0, 478], [-1, 0, 0], 'Грузовой лифт · Площадка 1', {platform: [8, 6]});
  for (const [n, cx] of S) P.terminal(`settlement_cargo_h${n}`, 'cargo', [cx + 20.5 * Math.sign(cx), 0, zb + 14], [-Math.sign(cx), 0, 0], `Грузовой лифт · А${n}`, {platform: [6, 8]});
  P.floor('settlement_field', -170, 442, 170, 640, 0);
  P.floor('settlement_gallery', -2, 300, 2, 402, 0);
  // Water reserve tanks, ore heaps, solar rows, a mast.
  for (let i = 0; i < 4; i++) P.solid('tank', [180 + i * 36, 0, 300], [208 + i * 36, 34, 328], {shape: 'cyl_y', style: 'water'});
  for (let i = 0; i < 3; i++) P.solid('tank', [-260 - i * 40, 0, 330], [-228 - i * 40, 22, 362], {shape: 'cyl_y', style: 'ice'});
  P.solid('mast', [-300, 0, 520], [-294, 120, 526], {style: 'mast'});
  P.decor.push(
    {kind: 'solar', rect: [260, -300, 520, 200], step: 26},
    {kind: 'heaps', list: [[-330, 470, 26], [-380, 520, 20], [-300, 560, 18]]},
    {kind: 'field_lights', rect: [-170, 442, 170, 640]},
    {kind: 'dome', a: DOME.a, h: DOME.h, rho: r2(rho), cy: r2(cy)},
    {kind: 'road', line: [[0, 640], [0, 1300], [-500, 2100]], w: 12},
    {kind: 'sign', pos: [0, 15, 442.1], facing: [0, 0, 1], text: 'КУПОЛ · РУДА · ВОДА', w: 40, h: 4, big: true},
    {kind: 'waysign', pos: [4.5, 2.4, 330], facing: [0, 0, -1], stand: true, lines: [['↑', 'Площадка 1 · 160 м'], ['↑', 'Ангары А1 А2']]},
  );
  const spawn = [0, 1.8, 312];
  const walk = [[0, 312], [0, 402], [0, 442], [0, 470]];
  console.error(`settlement: ${P.solids.length} solids`);
  return {P, spawn, walk};
}

// ---------- the outpost on the moon (showcase stage 5) ----------

/**
 * «Рудный-7», a small mining outpost 6.5 km south-west of the settlement,
 * captured by pirates (ТЗ 11; SC 5.0's PvE bunker missions): a landing pad
 * in the south, a yard with low crates (1.25 m, the ТЗ's containers) and
 * two concrete screens 3 × 1 × 2 m along the approach, the command module
 * (enterable: one room behind a door), the store module, the power module
 * with radiators, a comm mast, solar rows. Four gunmen at posts behind
 * cover (`npcs`, read by the core). Everything in the outpost's own frame,
 * y up, ground at 0, the ship lands nose to −z.
 */
function buildOutpost() {
  const P = new Place('outpost', 'Аванпост «Рудный-7»');
  P.floor('outpost_apron', -36, -32, 36, 34, 0);
  P.floor('outpost_ground', -60, 34, 60, 110, 0);
  P.pad('outpost_pad_1', [0, 0, 66], PAD, 'Площадка аванпоста', {number: '1', open: true});
  // The command module: one room, a door in its south wall.
  const cmd = {min: [-9, 0, -24], max: [9, 5, -8]};
  const room = {min: [-8, 0, -23], max: [8, 3.6, -9]};
  const door = {min: [-1.2, 0, -9.01], max: [1.2, 2.6, -7.99]};
  for (const b of carveBlock(cmd, [room, door])) P.solid('module', b.min, b.max, {style: 'outpost_module', group: 'cmd'});
  P.room('outpost_cmd', 'outpost_room', room.min, room.max, {name: 'Командный модуль'});
  P.floor('outpost_cmd_floor', room.min[0], room.min[2], room.max[0], room.max[2], 0);
  P.floor('outpost_cmd_door', door.min[0], door.min[2], door.max[0], door.max[2], 0);
  // Inside: a console desk along the north wall and a crate as cover.
  P.solid('desk', [-6, 0, -23], [-1, 1.0, -22.2], {style: 'outpost_dark'});
  P.solid('crate', [-3.2, 0, -16.4], [0.6, 1.25, -15.15], {style: 'outpost_crate', id: 'outpost_crate_in'});
  P.solid('rack', [5.6, 0, -22.8], [7.8, 2.6, -18], {style: 'outpost_dark'});
  // The store module (east) and the power module (west), tubes between.
  P.solid('module', [14, 0, -24], [26, 4.5, -8], {style: 'outpost_module', id: 'outpost_store'});
  P.solid('module', [-26, 0, -22], [-14, 4, -10], {style: 'outpost_module', id: 'outpost_power'});
  P.solid('tube', [9, 1.2, -17.5], [14, 3.4, -14.5], {shape: 'cyl_x', style: 'outpost_tube'});
  P.solid('tube', [-14, 1.2, -17.5], [-9, 3.4, -14.5], {shape: 'cyl_x', style: 'outpost_tube'});
  for (let i = 0; i < 3; i++) P.solid('radiator', [-30, 0.4, -21 + i * 4], [-26.2, 3.4, -20.6 + i * 4], {style: 'radiator'});
  // The yard: low crates (cover for both sides) and the concrete screens.
  P.solid('crate', [-4, 0, 14], [2, 1.25, 15.25], {style: 'outpost_crate', id: 'outpost_crate_1'});
  P.solid('crate', [6, 0, 8], [12, 1.25, 9.25], {style: 'outpost_crate', id: 'outpost_crate_2'});
  P.solid('crate', [-15, 0, 4], [-9, 1.25, 5.25], {style: 'outpost_crate', id: 'outpost_crate_3'});
  P.solid('crate', [13, 0, -4], [19, 1.25, -2.75], {style: 'outpost_crate', id: 'outpost_crate_4'});
  P.solid('crate', [20, 0, 12], [22.5, 2.5, 14.5], {style: 'outpost_crate', id: 'outpost_crate_5'});
  P.solid('screen', [-8, 0, 38], [-5, 2, 39], {style: 'outpost_screen', id: 'outpost_screen_1'});
  P.solid('screen', [4, 0, 30], [7, 2, 31], {style: 'outpost_screen', id: 'outpost_screen_2'});
  // The comm mast (drawn by the page: its light shows who holds the outpost).
  P.solid('mast', [-18.4, 0, -2.4], [-17.6, 22, -1.6], {hidden: true, id: 'outpost_mast'});
  P.decor.push(
    {kind: 'outpost', mast: [-18, 0, -2], mast_h: 22, solar: [32, -34, 60, 14], lamps: [[-30, 24], [30, 24], [-30, -28], [30, -30]],
      beacons: [[0, 5.2, -16], [20, 4.7, -16], [-20, 4.2, -16]], door: [0, 0, -8]},
    {kind: 'sign', pos: [0, 4.0, -7.95], facing: [0, 0, 1], text: 'РУДНЫЙ-7', w: 8, h: 1.1, big: true},
  );
  // The gunmen: a post behind cover, facing the approach (+z, the pad).
  const npcs = [
    {id: 'npc_1', name: 'Стрелок у ворот', pos: [-1, 0, 12.4], face: [0, 0, 1]},
    {id: 'npc_2', name: 'Стрелок во дворе', pos: [9, 0, 6.6], face: [0, 0, 1]},
    {id: 'npc_3', name: 'Стрелок у склада', pos: [16, 0, -5.6], face: [-0.3, 0, 1]},
    {id: 'npc_4', name: 'Стрелок в модуле', pos: [-1.4, 0, -17.8], face: [0, 0, 1]},
  ];
  const spawn = [0, 1.8, 50];
  const walk = [[0, 52], [0, 20], [-6, 20], [-6, 10], [-0.2, 0], [0, -12]];
  console.error(`outpost: ${P.solids.length} solids`);
  return {P, spawn, walk, npcs};
}

// ---------- checks: the walks are walkable ----------

function checkWalk(P, walk, y, label) {
  const R = 0.3;
  let len = 0;
  for (let i = 0; i + 1 < walk.length; i++) {
    const [a, b] = [walk[i], walk[i + 1]];
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    len += L;
    for (let s = 0; s <= L; s += 0.25) {
      const x = a[0] + (b[0] - a[0]) * s / L, z = a[1] + (b[1] - a[1]) * s / L;
      const onFloor = P.floors.some((f) => x >= f.min[0] - 1e-6 && x <= f.max[0] + 1e-6 && z >= f.min[1] - 1e-6 && z <= f.max[1] + 1e-6 && Math.abs(f.y - y) < 0.01)
        || P.pads.some((p) => Math.abs(x - p.center[0]) <= p.size[0] / 2 && Math.abs(z - p.center[2]) <= p.size[1] / 2);
      if (!onFloor) throw new Error(`${label}: no floor at ${x.toFixed(1)}, ${z.toFixed(1)}`);
      for (const so of P.solids) {
        if (so.max[1] <= y + 0.05 || so.min[1] >= y + 1.9) continue;
        if (x + R > so.min[0] && x - R < so.max[0] && z + R > so.min[2] && z - R < so.max[2]) {
          throw new Error(`${label}: ${so.id} (${so.kind}) blocks the walk at ${x.toFixed(1)}, ${z.toFixed(1)}`);
        }
      }
    }
  }
  console.error(`${label}: walk ${len.toFixed(1)} m, clear`);
  return len;
}

function checkTerminals(P, y) {
  for (const t of P.terminals) {
    // A body standing 1.2 m in front of the screen reaches it (2.5 m).
    const f = t.facing;
    const stand = [t.pos[0] + f[0] * 1.2, y, t.pos[2] + f[2] * 1.2];
    const blocked = P.solids.find((so) => so.max[1] > y + 0.05 && so.min[1] < y + 1.8
      && stand[0] + 0.3 > so.min[0] && stand[0] - 0.3 < so.max[0] && stand[2] + 0.3 > so.min[2] && stand[2] - 0.3 < so.max[2]);
    if (blocked) throw new Error(`${P.id}: terminal ${t.id} faces ${blocked.id}`);
  }
}

// ---------- frames ----------

async function moonHeight(dir, rings = [3500, 4200, 5000]) {
  if (!existsSync(PKG + '/cascade_web.js')) return {h: 0, note: 'no core: radius only'};
  const {default: init, MvpWorld} = await import(pathToFileURL(resolve(PKG, 'cascade_web.js')).href);
  await init({module_or_path: readFileSync(PKG + '/cascade_web_bg.wasm')});
  const w = new MvpWorld(WORLD_SEED);
  // Natural ground on a ring 3.5–5 km out, beyond any old flattening.
  const y = norm(dir), x = norm(cross(y, [0, 0, 1])), z = cross(x, y);
  const hs = [];
  for (const r of rings) for (let k = 0; k < 24; k++) {
    const a = k / 24 * Math.PI * 2;
    const p = [0, 1, 2].map((i) => y[i] * R_M + x[i] * r * Math.cos(a) + z[i] * r * Math.sin(a));
    const d = new Float64Array(norm(p));
    hs.push(w.terrain(1, d)[0]);
  }
  hs.sort((a, b) => a - b);
  return {h: Math.round(hs[hs.length >> 1]), note: `median of ${hs.length}, range ${hs[0].toFixed(0)}…${hs[hs.length - 1].toFixed(0)}`};
}

// ---------- assemble ----------

function pack(P, extra) {
  return {
    name: P.name,
    ...extra.head,
    pads: P.pads,
    terminals: P.terminals,
    floors: P.floors,
    rooms: P.rooms,
    hangars: P.hangars,
    decor: P.decor,
    ...extra.tail,
    solids: P.solids,
  };
}

const rng = mulberry32(SEED);
const city = buildCity(mulberry32(SEED ^ 0x0C17));
const station = buildStation(mulberry32(SEED ^ 0x57A7));
const belt = buildBelt(mulberry32(SEED ^ 0xBE17));
const sett = buildSettlement(mulberry32(SEED ^ 0x5E77));
const outpost = buildOutpost();
void rng;

// Navigation lights for the belt station and the settlement: red on the
// tops of towers and masts, steady amber flames on flare stacks, red/green
// at the hull's ends, white strobes on the tallest masts.
function autoNav(P, extra = []) {
  const nav = [];
  let k = 0;
  for (const so of P.solids) {
    const h = so.max[1] - so.min[1], w = Math.max(so.max[0] - so.min[0], so.max[2] - so.min[2]);
    const c = [(so.min[0] + so.max[0]) / 2, so.max[1] + 1.5, (so.min[2] + so.max[2]) / 2];
    if (so.style === 'refinery' && h > 30) nav.push([...c, 0, (k++ % 7) / 7]);
    if (so.style === 'mast' && h > 100) nav.push([c[0], c[1] + 2, c[2], so.shape === 'cyl_y' ? 4 : 2, (k++ % 5) / 5]);
  }
  P.decor.push({kind: 'navlights', list: [...nav, ...extra].map((n) => n.map(r2))});
}
autoNav(belt.P, [[-478, 30, -150, 0, 0], [-478, 30, 150, 0, 0], [478, 30, -150, 1, 0], [478, 30, 150, 1, 0], [-478, -110, 0, 0, 0.5], [478, -110, 0, 1, 0.5]]);
autoNav(sett.P, [[0, 141, 0, 2, 0], [-400, 6, 0, 0, 0.2], [400, 6, 0, 1, 0.2], [0, 6, -400, 0, 0.6], [0, 6, 400, 1, 0.6]]);

const lens = {
  city: checkWalk(city.P, city.walk, CITY_Y, 'city'),
  home: checkWalk(city.P, city.home.walk_up.slice(0, -1), city.home.fy, 'city apartment') + checkWalk(city.P, city.home.walk_down.slice(1), CITY_Y, 'city lobby'),
  station: checkWalk(station.P, station.walk, 0, 'station'),
  belt_station: checkWalk(belt.P, belt.walk, 0, 'belt'),
  settlement: checkWalk(sett.P, sett.walk, 0, 'settlement'),
  outpost: checkWalk(outpost.P, outpost.walk, 0, 'outpost'),
};
checkTerminals(city.P, CITY_Y);
for (const P of [station.P, belt.P, sett.P, outpost.P]) checkTerminals(P, 0);

const sin30 = 0.5, cos30 = Math.sqrt(3) / 2;
const beltY = [sin30, -cos30, 0];
const beltX = norm(cross(beltY, [0, 0, 1]));
const beltZ = cross(beltX, beltY);
const sDir = norm([0.35, -0.88, 0.32]);
const sX = norm(cross(sDir, [0, 0, 1]));
const sZ = cross(sX, sDir);
const mh = await moonHeight(sDir);
console.error(`settlement ground: ${mh.h} m (${mh.note})`);
const sOrigin = sDir.map((v, i) => MOON[i] + v * (R_M + mh.h));
// The outpost: 6.5 km from the settlement along its local (−3000, 5800);
// its ground sampled on a ring 1.0–1.5 km out (beyond its own flattening,
// clear of the settlement's).
const oDir = norm([0, 1, 2].map((i) => sDir[i] * R_M + sX[i] * -3000 + sZ[i] * 5800));
const oX = norm(cross(oDir, [0, 0, 1]));
const oZ = cross(oX, oDir);
const oh = await moonHeight(oDir, [1000, 1250, 1500]);
console.error(`outpost ground: ${oh.h} m (${oh.note})`);
const oOrigin = oDir.map((v, i) => MOON[i] + v * (R_M + oh.h));

const ST_TILT = 58 * Math.PI / 180;
const ST_X = [Math.cos(ST_TILT), -Math.sin(ST_TILT), 0], ST_Y = [Math.sin(ST_TILT), Math.cos(ST_TILT), 0];
const fr = (origin, x, y, z) => ({origin: origin.map((v) => Math.round(v * 1e6) / 1e6), x: x.map((v) => Math.round(v * 1e9) / 1e9), y: y.map((v) => Math.round(v * 1e9) / 1e9), z: z.map((v) => Math.round(v * 1e9) / 1e9)});

const data = {
  version: 2,
  generator: `apps/mvp/tools/gen-places.mjs seed ${SEED}`,
  city: pack(city.P, {
    head: {
      frame: fr([0, R_P, 0], [1, 0, 0], [0, 1, 0], [0, 0, 1]),
      gravity: 9.81,
      spawn: v2(city.spawn),
      // Where the first build woke the body (by the old hab on the embankment): the debugger's «Набережная».
      spawn_embankment: v2(city.oldSpawn),
      qt_arrival: [0, 30000, 0],
      walk: {points: city.walk.map(v2), y: CITY_Y, length: r2(lens.city)},
      home: {...city.home, walk_up: city.home.walk_up.map(v2), walk_down: city.home.walk_down.map(v2), length: r2(lens.home)},
    },
    tail: {
      river: RIVERS.map((r) => ({name: r.name, points: r.points, width: r.width})),
      flatten: {radius: FLAT_R, blend: 3000, height: CITY_Y},
      built: {rx: 3800, rz: 3000, cx: 900, cz: 0, arid: 8200},
      quays: city.quays,
    },
  }),
  station: pack(station.P, {
    head: {
      // Tilted 58° about z so the planet (R 1 000 km, 405 km below, 45°
      // across) fills the lower view from the deck's east edge and the
      // approach from the west; the station's gravity is its own (−y local).
      frame: fr([0, R_P + 405_000, 0], ST_X, ST_Y, [0, 0, 1]),
      gravity: 9.81,
      spawn: v2(station.spawn),
      qt_arrival: [-2400, 900, 4400],
      walk: {points: station.walk.map(v2), y: 0, length: r2(lens.station)},
    },
    tail: {},
  }),
  belt_station: pack(belt.P, {
    head: {
      frame: fr([MOON[0] + 620_000 * sin30, MOON[1] - 620_000 * cos30, 0], beltX, beltY, beltZ),
      gravity: 3,
      spawn: v2(belt.spawn),
      qt_arrival: [-300, 400, 5000],
      walk: {points: belt.walk.map(v2), y: 0, length: r2(lens.belt_station)},
    },
    tail: {},
  }),
  settlement: pack(sett.P, {
    head: {
      frame: fr(sOrigin, sX, sDir, sZ),
      gravity: 1.62,
      spawn: v2(sett.spawn),
      qt_arrival: [0, 4500, 4200],
      walk: {points: sett.walk.map(v2), y: 0, length: r2(lens.settlement)},
      ground: mh.h,
    },
    tail: {flatten: {radius: 1300, blend: 1600, height: mh.h}},
  }),
  outpost: pack(outpost.P, {
    head: {
      frame: fr(oOrigin, oX, oDir, oZ),
      gravity: 1.62,
      spawn: v2(outpost.spawn),
      qt_arrival: [900, 1500, 3800],
      walk: {points: outpost.walk.map(v2), y: 0, length: r2(lens.outpost)},
      ground: oh.h,
    },
    tail: {flatten: {radius: 240, blend: 520, height: oh.h}, npcs: outpost.npcs.map((n) => ({...n, pos: v2(n.pos), face: n.face.map(r3)}))},
  }),
};

// Compact JSON: one solid, floor or terminal per line.
function write(v, ind = '') {
  if (Array.isArray(v)) {
    if (v.every((x) => typeof x === 'number' || typeof x === 'string')) return JSON.stringify(v);
    if (v.every((x) => Array.isArray(x) && x.every((y) => typeof y === 'number'))) return JSON.stringify(v);
    return '[\n' + v.map((x) => ind + '  ' + (typeof x === 'object' && x && !Array.isArray(x) && !('points' in x) && !('solids' in x) ? JSON.stringify(x) : write(x, ind + '  '))).join(',\n') + '\n' + ind + ']';
  }
  if (v && typeof v === 'object') {
    const ks = Object.keys(v);
    return '{\n' + ks.map((k) => `${ind}  ${JSON.stringify(k)}: ${write(v[k], ind + '  ')}`).join(',\n') + '\n' + ind + '}';
  }
  return JSON.stringify(v);
}
const text = write(data) + '\n';
writeFileSync(OUT, text);
const counts = Object.entries(data).filter(([, p]) => typeof p === 'object').map(([k, p]) => `${k} ${p.solids.length}`).join(', ');
console.error(`wrote ${OUT}: ${(text.length / 1024).toFixed(0)} KB; solids: ${counts}`);
