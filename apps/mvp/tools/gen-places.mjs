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
import {createLine, stopPlace} from '../src/line.mjs';
import {createRing} from '../src/ring.mjs';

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
  // Cut below the floor too: the works under its grates are drawn by the hangar's model.
  const interior = {min: [cx - H.w / 2 + H.wall, y0 - 0.8, zBack + H.wall], max: [cx + H.w / 2 - H.wall, y0 + H.h, zFront - H.wall]};
  const gate = {min: [cx - H.gw / 2, y0 - 0.8, zFront - H.wall - 0.01], max: [cx + H.gw / 2, y0 + H.gh, zFront + 0.01]};
  return {interior, gate, zFront};
}

const BAY = JSON.parse(readFileSync(resolve(here, '../models/bay.json'), 'utf8'));

/**
 * The inside of a hangar (models/bay.json, one model for all of them): its
 * walls' works, the things along them, the freight lift, a way through the
 * back wall and beside the gate; `open` names the doors this hangar has.
 */
function hangarBay(P, n, cx, y0, zBack, {open = [], name, cargo, repair}) {
  const at = (b) => [[cx + b[0], y0 + b[1], zBack + b[2]], [cx + b[3], y0 + b[4], zBack + b[5]]];
  const [x0, , z0, x1, , z1] = BAY.room, H = HANGAR, hid = {hidden: true};
  const {back, front} = BAY.doors, gate = BAY.gate;
  P.room(`${n}`, 'hangar', ...at([-H.w / 2 + H.wall, 0, H.wall, H.w / 2 - H.wall, H.h, H.d - H.wall]));
  P.solid('floor', ...at([-H.w / 2 + H.wall, -0.8, 0, H.w / 2 - H.wall, 0, H.d]), hid);
  P.solid('lining', ...at([-H.w / 2 + H.wall, 0, H.wall, x0, H.h, H.d - H.wall]), hid);
  P.solid('lining', ...at([x1, 0, H.wall, H.w / 2 - H.wall, H.h, H.d - H.wall]), hid);
  for (const [a, b] of [[x0, back[0]], [back[3], x1]]) P.solid('lining', ...at([a, 0, H.wall, b, H.h, z0]), hid);
  P.solid('lining', ...at([back[0], back[4], H.wall, back[3], H.h, z0]), hid);
  for (const [a, b] of [[x0, front[0]], [front[3], gate[0]], [gate[3], x1]]) P.solid('lining', ...at([a, 0, z1, b, H.h, H.d - H.wall]), hid);
  P.solid('lining', ...at([front[0], front[4], z1, front[3], H.h, H.d - H.wall]), hid);
  for (const d of ['back', 'front']) if (!open.includes(d)) P.solid('door', ...at(d === 'back' ? [back[0], 0, 1.3, back[3], back[4], z0 - 0.1] : [front[0], 0, z1 + 0.1, front[3], front[4], 38.7]), {style: 'airlock'});
  for (const t of BAY.things) P.solid('thing', ...at(t.box), hid);
  P.floor(`${n}_floor`, cx + x0, zBack + (open.includes('back') ? 0 : z0), cx + x1, zBack + H.d, y0);
  P.terminal(cargo, 'cargo', [cx + BAY.cargo[0], y0, zBack + BAY.cargo[2]], [-1, 0, 0], `Грузовой лифт · ${name}`, {platform: [6, 8]});
  if (repair) P.terminal(repair, 'repair', [cx + BAY.repair[0], y0 + BAY.repair[1], zBack + BAY.repair[2]], [1, 0, 0], 'Ремонт');
  P.decor.push({kind: 'kit', name: 'bay', at: [cx, y0, zBack]});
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

/**
 * Cut open boxes out of what is built already: every solid that `take` allows and every floor in them.
 * The first piece keeps the id, the others get a number after it, so the ids of the rest stay the same.
 * A drawn solid gives way `works` metres more: the model's walls stand behind the colliders.
 */
function cutPlace(P, rooms, take, works) {
  const meet = (a, b) => a.min.every((v, i) => v < b.max[i] - 1e-6 && a.max[i] > b.min[i] + 1e-6);
  P.solids = P.solids.flatMap((s) => {
    if (!take(s)) return [s];
    const near = (s.hidden ? rooms : rooms.map((r) => grown(r.min, r.max, works))).filter((r) => meet(s, r));
    if (!near.length) return [s];
    return carveBlock(s, near).map((b, i) => ({...s, id: i ? P.uid(`${s.id}_${i + 1}`) : s.id, min: v2(b.min), max: v2(b.max)}));
  });
  P.floors = P.floors.flatMap((f) => {
    const flat = {min: [f.min[0], f.y - 0.1, f.min[1]], max: [f.max[0], f.y + 0.1, f.max[1]]};
    const near = rooms.filter((r) => r.min[1] < f.y - 0.05 && r.max[1] >= f.y && meet(flat, r)).map((r) => ({min: [r.min[0], f.y - 1, r.min[2]], max: [r.max[0], f.y + 1, r.max[2]]}));
    if (!near.length) return [f];
    return carveBlock(flat, near).map((b, i) => ({id: i ? P.uid(`${f.id}_${i + 1}`, 'floor') : f.id, min: v2([b.min[0], b.min[2]]), max: v2([b.max[0], b.max[2]]), y: f.y}));
  });
}

/**
 * The storey of boxes under the hangars А1 and А2: two lanes between two rows of boxes, the shafts of the two floors
 * that are lifts, and the people's way down: a lift from the technical passage, a gallery under the ceiling, stairs.
 */
function buildStorey(P) {
  const {grid, gates, platform, ceiling, deck} = PORT, Y0 = STOREY.y, {people} = STOREY;
  let n = 0;
  /** A hidden solid with a number of its own: the ids of the rest of the city stay as they were. */
  const put = (kind, a, z) => P.solid(kind, a, z, {id: `city_storey_${++n}`, hidden: true});
  const colX = (c) => grid.x0 + (c - grid.col0) * grid.pitch, gap = 0.15;
  const x0 = colX(0) - grid.pitch / 2, x1 = colX(grid.cols - 1) + grid.pitch / 2, [back, a0, a1, south] = grid.edges;
  const is = (list, c, r) => list.some((q) => q[0] === c && q[1] === r);
  const rooms = [{min: [x0, Y0, a0], max: [x1, ceiling, a1]}], boxes = [];
  // The pilot's hall by the stairs, beside it the shaft of the room that rides, behind it the way to the lift (ADR 0099, ADR 0104).
  const {own} = STOREY, {stand, hall, gate: door, front} = PORT.private, sx = colX(stand[0]), ox0 = sx - STOREY.half, ox1 = colX(hall[0]) + STOREY.half;
  const dx0 = sx - door.w / 2, dx1 = sx + door.w / 2, [w0, w1] = own.wall, [px0, px1, py0, py1] = own.pane;
  rooms.push({min: [ox0, Y0, back], max: [ox1, ceiling, a0 + 0.01]});
  // Down from it: an opening as wide as the storey's box, the wide shaft, the ring, the deep hangar with its bay, the balcony and its lift.
  const {well, shaft, lift: ride, floor: FD} = DEEP, sz = grid.rows[stand[1]], [hx0, hz0, hx1, hz1] = DEEP.hall, [bx0, bz0, bx1, bz1] = DEEP.balcony;
  rooms.push({min: [ox0, shaft.top - 0.01, back], max: [own.line - 0.3, Y0 + 0.01, w0]});
  rooms.push({min: [sx - shaft.half[0], well.top - 0.01, sz - shaft.half[1]], max: [sx + shaft.half[0], shaft.top, sz + shaft.half[1]]});
  rooms.push({min: [well.at[0] - well.r, -420, well.at[1] - well.r], max: [well.at[0] + well.r, well.top, well.at[1] + well.r]});
  rooms.push({min: [hx0, FD, hz0], max: [hx1, FD + DEEP.h, hz1]});
  rooms.push({min: [DEEP.bay[0], FD - DEEP.pit, DEEP.bay[1]], max: [DEEP.bay[2], FD + 0.01, DEEP.bay[3] + 0.01]});
  rooms.push({min: [DEEP.bay[0], FD - DEEP.pit, DEEP.bay[3] - 0.01], max: [DEEP.bay[2], FD + PORT.private.room.h + 0.7, well.at[1] - well.r + 0.01]});
  rooms.push({min: [bx0, FD, bz0 - 0.01], max: [bx1, FD + DEEP.balcony_h, bz1]});
  const [rx0, rz0, rx1, rz1] = ride.car, wallz = 0.3;
  rooms.push({min: [ride.lobby[0], Y0, ride.lobby[1]], max: [ride.lobby[2], Y0 + ride.lobby_h, ride.lobby[3]]});
  rooms.push({min: [ride.passage[0], Y0, ride.passage[1]], max: [ride.passage[2], Y0 + ride.lobby_h, back + 0.01]});
  rooms.push({min: [rx0 - wallz, well.top - 0.01, ride.lobby[3] - 0.01], max: [rx1 + wallz, Y0 + ride.h + 0.6, rz1 + 0.4]});
  for (const row of [0, 3]) for (let c = 0; c < grid.cols; c++) {
    if (is(grid.solid, c, row)) continue;
    if (is([stand, hall], c, row)) { boxes.push({c, row, x: colX(c), own: true}); continue; }
    const gate = row === 3 && gates.find((g) => g.col === c), half = gate ? platform.w / 2 + gap : STOREY.half;
    const [z0, z1] = row ? [a1 - 0.01, south] : [back, a0 + 0.01];
    rooms.push({min: [colX(c) - half, Y0, z0], max: [colX(c) + half, ceiling, z1]});
    if (!gate) boxes.push({c, row, x: colX(c)});
  }
  // The shafts: from the pit with the magazine up through the deck.
  const shafts = gates.map((g) => ({id: g.id, pad: g.pad, min: [g.x - platform.w / 2 - gap, g.z - platform.l / 2 - gap], max: [g.x + platform.w / 2 + gap, g.z + platform.l / 2 + gap]}));
  for (const s of shafts) rooms.push({min: [s.min[0], Y0 - STOREY.pit, s.min[1]], max: [s.max[0], deck + 0.05, s.max[1]]});
  // The people's lift: its car hangs down from the ceiling to the gallery's height.
  const [cx0, cz0, cx1, cz1] = people.car, gy = Y0 + people.gallery_y;
  rooms.push({min: [cx0, ceiling - 0.01, cz0], max: [cx1, deck + people.car_h, cz1]});
  rooms.push({min: [cx0 + 0.4, deck, people.door - 0.05], max: [cx1 - 0.4, deck + 2.6, cz0 + 0.01]});
  const [kx0, kz0, kx1, kz1] = people.core;
  rooms.push({min: [kx0, Y0, kz0], max: [kx1, ceiling, kz1]});
  cutPlace(P, rooms, (s) => ['quay', 'mass', 'floor'].includes(s.kind) && !s.far, 1.3);
  buildDeep(P, put);

  // The hangars' floors that move: the core's ground for a ship, drawn and stood on by src/hangars.mjs.
  for (const s of shafts) P.solid('floor', [s.min[0], deck - 0.8, s.min[1]], [s.max[0], deck, s.max[1]], {id: `${s.pad}_lift`, hidden: true, lift: s.id});
  // The storey's floor goes round the opening of the room; the room brings its own.
  P.floor('city_storey_floor', x0, a0, x1, south, Y0);
  P.floor('city_storey_floor_w', x0, back, ox0, a0, Y0);
  P.floor('city_storey_floor_s', ox0, w0, x1, a0, Y0);
  P.floor('city_storey_floor_e', own.line - 0.3, back, x1, w0, Y0);
  P.floor('city_storey_way', ride.passage[0], ride.passage[1], ride.passage[2], back, Y0);
  P.floor('city_storey_lobby', ride.lobby[0], ride.lobby[1], ride.lobby[2], ride.lobby[3], Y0);
  P.floor('city_storey_gallery', people.gallery[0], people.gallery[1], people.gallery[2], people.car[1], Y0 + people.gallery_y);
  P.room('city_hall_own', 'hangar', [own.line, Y0, back], [ox1, ceiling, w0], {name: 'Холл · к личному ангару'});
  P.room('city_own_way', 'hangar', [ride.lobby[0], Y0, ride.lobby[1]], [ride.lobby[2], Y0 + ride.lobby_h, back], {name: 'Проход к лифту'});
  P.room('city_storey', 'hangar', [x0, Y0, back], [x1, ceiling, south], {name: 'Этаж боксов'});
  // What holds the ceiling, the beams over the boxes' mouths.
  const {z: colZ, half: ch} = STOREY.columns;
  // The post under the people's gallery ends there: it carries it, the way stays free.
  for (let c = 1; c < grid.cols; c++) { const x = x0 + c * grid.pitch, under = x > people.gallery[0] && x < people.gallery[2]; put('column', [x - ch, Y0, colZ - ch], [x + ch, under ? gy - 0.3 : ceiling, colZ + ch]); }
  for (const b of boxes) if (!b.own) put('beam', [b.x - STOREY.half, Y0 + STOREY.head, b.row ? a1 : a0 - 1.2], [b.x + STOREY.half, ceiling, b.row ? a1 + 1.2 : a0]);
  // The front of the own hangar: a wall with the gate, a wall with a window to the lanes. The gates' leaves are src/hangars.mjs's.
  put('mass', [ox0, Y0, w0], [dx0, ceiling, w1]);
  put('mass', [dx1, Y0, w0], [kx0 + 0.01, ceiling, w1]);
  put('beam', [dx0, Y0 + door.h, w0], [dx1, ceiling, w1]);
  put('mass', [kx1 - 0.01, Y0, w0], [px0, ceiling, w1]);
  put('mass', [px1, Y0, w0], [ox1, ceiling, w1]);
  put('mass', [px0, Y0, w0], [px1, Y0 + py0, w1]);
  put('mass', [px0, Y0 + py1, w0], [px1, ceiling, w1]);
  put('glass', [px0, Y0 + py0, front - 0.05], [px1, Y0 + py1, front + 0.05]);
  // The wall to the shaft of the room: its windows are hard, its door is src/hangars/deep.mjs's.
  const [lz0, lz1] = DEEP.landing.z, wl = own.line - 0.3, wr = own.line + 0.3;
  put('mass', [wl, Y0, back], [wr, ceiling, lz0]);
  put('mass', [wl, Y0, lz1], [wr, ceiling, people.core[1] + 0.01]);
  put('mass', [wl, Y0 + DEEP.landing.h, lz0], [wr, ceiling, lz1]);
  // What stands in the boxes.
  for (const b of boxes) for (const t of STOREY.kinds[STOREY.pick[`${b.c},${b.row}`]] ?? []) {
    const z = t.u.map((u) => (b.row ? south - u : back + u));
    put('thing', [b.x + t.x[0], Y0, z[0]], [b.x + t.x[1], Y0 + t.h, z[1]]);
  }
  // The cabinets of the ship terminals.
  for (const {pos: q} of PORT.private.posts) put('thing', [q[0] - 0.9, q[1] - 1.4, q[2] - 0.5], [q[0] + 0.9, q[1] + 0.8, q[2] + 0.04]);
  // The people's way: the car's shaft below the ceiling, the gallery with its rails, the stairs.
  const wall = 0.12, H = people.car_h;
  put('works', [cx0 - wall, gy - 0.3, cz0], [cx0, ceiling, cz1]);
  put('works', [cx1, gy - 0.3, cz0], [cx1 + wall, ceiling, cz1]);
  put('works', [cx0 - wall, gy - 0.3, cz1], [cx1 + wall, ceiling, cz1 + wall]);
  put('works', [cx0, gy + H, cz0 - wall], [cx1, ceiling, cz0]);
  const [gx0, gz0, gx1, gz1] = people.gallery;
  put('gallery', [gx0, gy - 0.3, gz0], [gx1, gy, cz1]);
  for (const x of [gx0, gx1 - 0.08]) put('railing', [x, gy, gz0], [x + 0.08, gy + 1.1, gz1]);
  const T = 0.3, {rise, tread, from, wide} = people.stairs, [dz0, dz1] = people.doors, [ex0, ex1] = people.out;
  put('mass', [kx0, Y0, kz0], [kx1, ceiling, kz0 + T]);
  put('mass', [kx0, Y0, kz0 + T], [kx0 + T, ceiling, kz1]); // to the shaft of the room the stairs have no door
  for (const x of [kx1 - T]) {
    put('mass', [x, Y0, kz0 + T], [x + T, ceiling, dz0]);
    put('mass', [x, Y0, dz1], [x + T, ceiling, kz1]);
    put('mass', [x, Y0 + 2.2, dz0], [x + T, ceiling, dz1]);
  }
  put('mass', [kx0 + T, Y0, kz1 - T], [ex0, gy - 0.3, kz1]);
  put('mass', [ex1, Y0, kz1 - T], [kx1 - T, gy - 0.3, kz1]);
  put('mass', [ex0, Y0 + 2.2, kz1 - T], [ex1, gy - 0.3, kz1]);
  put('mass', [kx0 + T, gy - 0.3, kz1 - T], [gx0 + 0.4, ceiling, kz1]);
  put('mass', [gx1 - 0.4, gy - 0.3, kz1 - T], [kx1 - T, ceiling, kz1]);
  put('mass', [gx0 + 0.4, gy + 2.6, kz1 - T], [gx1 - 0.4, ceiling, kz1]);
  put('mass', [kx0, ceiling - 0.3, kz0], [kx1, ceiling, kz1]);
  // Two flights side by side, a landing at the top, one half way at the north end.
  const mid = Y0 + people.gallery_y / 2, step = people.gallery_y / 2 / rise, end = from - rise * tread;
  put('stairs', [kx0 + T, gy - 0.25, from], [kx1 - T, gy, kz1]);
  put('stairs', [kx0 + T, mid - 0.25, kz0 + T], [kx1 - T, mid, end + tread]);
  for (let i = 1; i < rise; i++) {
    const z = from - i * tread, w = [kx0 + T, kx0 + T + wide], e = [kx1 - T - wide, kx1 - T];
    put('stairs', [w[0], gy - i * step - 0.25, z], [w[1], gy - i * step, z + tread]);
    put('stairs', [e[0], Y0 + i * step - 0.25, z], [e[1], Y0 + i * step, z + tread]);
  }
  // A wall between the flights and a rail along the landing's edge.
  put('railing', [kx0 + T + wide, Y0, end + tread], [kx1 - T - wide, gy + 1.1, from]);
  put('railing', [kx0 + T + wide, gy, from - 0.06], [kx1 - T, gy + 1.1, from]);
  /** Where the deck, the pads and the ground are no floor for the body. */
  return shafts.map((s) => [...s.min, ...s.max]).concat([[cx0, cz0, cx1, cz1]]).map(v2);
}

/** The deep hangar at the bottom of the ring shaft (ADR 0104): floors, what stands in it, the balcony; what moves is src/hangars/deep.mjs's. */
function buildDeep(P, put) {
  const FD = DEEP.floor, [x0, z0, x1, z1] = DEEP.hall, [b0, bz, b1] = DEEP.bay, [c0, cz0, c1, cz1] = DEEP.balcony, {lift, shelf} = DEEP;
  P.floor('city_deep_west', x0, z0, b0, z1, FD);
  P.floor('city_deep_north', b0, z0, b1, bz, FD);
  P.floor('city_deep_east', b1, z0, x1, z1, FD);
  P.floor('city_deep_balcony', c0, cz0, c1, cz1, FD);
  P.floor('city_deep_pit', b0, bz, b1, z1, FD - DEEP.pit);
  // Three steps out of the pit, in its corner.
  for (let i = 0; i < 3; i++) put('stairs', [b1 - 1.4, FD - DEEP.pit, bz + 0.02 + i * 0.42], [b1, FD - DEEP.pit + (3 - i) * 0.375, bz + 0.44 + i * 0.42]);
  P.room('city_deep', 'hangar', [x0, FD, z0], [x1, FD + DEEP.h, z1], {name: PORT.private.name});
  P.room('city_balcony', 'hangar', [c0, FD, cz0], [c1, FD + DEEP.balcony_h, cz1], {name: 'Балкон над колодцем'});
  for (const {box: b} of DEEP.things) put('thing', [b[0], FD + b[1], b[2]], [b[3], FD + b[4], b[5]]);
  // The posts of the hall stand out of its walls by half a metre, the crane's lie high.
  put('beam', [shelf[0], FD + shelf[4], shelf[1]], [shelf[2], FD + shelf[4] + 0.5, shelf[3]]);
  for (const [x, z] of [[shelf[0] + 0.5, shelf[1] + 0.5], [shelf[0] + 0.5, shelf[3] - 2], [shelf[2] - 8, shelf[1] + 0.5]]) put('column', [x - 0.25, FD, z - 0.25], [x + 0.25, FD + shelf[4], z + 0.25]);
  for (const [a, b, c, d] of DEEP.jambs) put('wall', [a, FD, b], [c, FD + DEEP.balcony_h, d]);
  // The balcony's rails, with a gap where the lift is.
  const rail = (a, b) => put('railing', [a[0], FD, a[1]], [b[0], FD + 1.1, b[1]]), t = 0.06;
  rail([c0, cz1 - t], [lift.car[0] - 0.12, cz1 + t]); rail([lift.car[2] + 0.12, cz1 - t], [c1, cz1 + t]);
  rail([c0 - t, -34.6], [c0 + t, cz1]); rail([c1 - t, -31], [c1 + t, cz1]);
  const [bx, , row] = [PORT.private.vault.berths, 0, PORT.private.vault.row - PORT.private.room.along], w = PORT.pallet.w / 2 + 0.25, l = PORT.pallet.l / 2 + 0.25;
  for (const x of bx) { put('thing', [x + w + 0.4, FD, row - 1], [x + w + 0.9, FD + 2.1, row + 0.2]); put('stairs', [x - 4, FD, row + l + 0.7], [x + 4, FD + 0.34, row + l + 1.2]); }
  { const [px, pz] = DEEP.crane.post; put('thing', [px - 0.6, FD, pz - 0.25], [px + 0.6, FD + 1.1, pz + 0.3]); }
  // What a hangar has: a freight lift, the repair post by the ship, a bench to build at.
  { const L = PORT.private.freight; P.terminal('city_cargo_b1', 'cargo', L.at, [-1, 0, 0], `Грузовой лифт · ${PORT.private.name}`, {platform: [L.half[0] * 2, L.half[1] * 2], floor: FD, plate: true}); }
  P.terminal('city_repair_b1', 'repair', [38.5, FD + 1.3, -38.76], [0, 0, -1], 'Ремонт', {floor: FD});
  P.terminal('city_bench_b1', 'bench', [86.4, FD + 1.1, -94.6], [0, 0, 1], `Верстак · ${PORT.private.name}`, {floor: FD});
}

// ---------- the city ----------

const CITY_Y = 20;
// The rifts (Alex, 22.12: «река у нас это не река, а раскол, где город уходит
// вниз»): three dry arms 490 m deep that meet at the port. The north and the
// south arms hold the strelka between them, the main one runs west.
const BED = -470, BANK = 24;
const RIFTS = [
  {name: 'north', width: 140, points: [[9800, -7600], [7200, -5400], [4600, -3500], [2500, -1600], [1250, -700], [620, -199], [-120, -199], [-246, 0]]},
  {name: 'south', width: 140, points: [[9800, 6200], [7200, 4900], [4900, 3300], [2500, 1450], [1250, 620], [620, 199], [-120, 199], [-246, 0]]},
  {name: 'main', width: 300, points: [[-246, 0], [-1500, 70], [-3600, 820], [-6400, 1900], [-10500, 2700]]},
];
const FLAT_R = 12000;

function riverBoxes() {
  return RIFTS.map((r) => {
    const xs = r.points.map((p) => p[0]), zs = r.points.map((p) => p[1]);
    const pad = r.width / 2 + BANK + 1;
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
    if (d < half + BANK) h = lerp(BED, h, smoothstep(half, half + BANK, d));
  }
  return h;
}

/** Metres from the edge of the nearest rift's bed: negative over the bed. */
const bedEdge = (x, z) => Math.min(...RIFTS.map((r) => polyDist(r.points, x, z) - r.width / 2));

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

// The city (showcase stage 7, 22.12): one machine without a ground level, as
// Alex asked for it: megastructures instead of houses, a rift that goes down
// out of sight instead of a river, blank walls with rare lights, landing on
// platforms over the drop. The port «Каскад» stands on the strelka between
// two arms of the rift, three open decks climb from it to the gate, a
// megadock 1.4 km across that ships fly through. The masses are Blender
// models (models/make_masses.py) on the volumes of models/masses.json; their
// number, shapes and places are decided by the agent, Лёша не смотрел.
const R_P = 1_000_000, R_M = 300_000, MOON = [0, 60_000_000, 0];
const GATE = {x: 2000, z: 0};
const FY = CITY_Y + 120;          // the apartment's floor
const TOWER7 = {x0: 10, x1: 66, z0: -96, z1: -48, h: 156};
const LIFT = {x0: 66.2, x1: 69.4, z0: -69.2, z1: -66.2};
const METRO = {z: -6, y: CITY_Y + 14, x0: -16, x1: 338};
const MASSES = JSON.parse(readFileSync(resolve(here, '../models/masses.json'), 'utf8'));
// The walk from the flat to the ship, rooms inside the port's body (Alex,
// 22.12: dense and intimate): one plan for the colliders and the model.
const HUB = JSON.parse(readFileSync(resolve(here, '../models/hub.json'), 'utf8'));
const HOME = JSON.parse(readFileSync(resolve(here, '../models/home.json'), 'utf8'));
// The line round the port and its stops (showcase stage 10): the way is kept clear, the stops are boxes with rooms.
const {comment: _, ...LINE} = JSON.parse(readFileSync(resolve(here, '../models/line.json'), 'utf8'));
const STOP = JSON.parse(readFileSync(resolve(here, '../models/stop.json'), 'utf8'));
// The ring of the main station, its line and the quarter one walks in (showcase stage 11).
const RING = JSON.parse(readFileSync(resolve(here, '../models/ring.json'), 'utf8')), QUARTER = JSON.parse(readFileSync(resolve(here, '../models/quarter.json'), 'utf8'));
// The storey of boxes under the hangars А1 and А2 (ADR 0098): its cells come from the core's plan, what stands in it from the model's.
const PORT = JSON.parse(readFileSync(resolve(here, '../../../crates/cascade-core/data/mvp-hangars.json'), 'utf8'));
const STOREY = JSON.parse(readFileSync(resolve(here, '../models/storey.json'), 'utf8'));
const DEEP = JSON.parse(readFileSync(resolve(here, '../models/deep.json'), 'utf8')); // the ring shaft and the deep hangar (ADR 0104)
const DOCK = JSON.parse(readFileSync(resolve(here, '../models/dock.json'), 'utf8'));
/** Two people who talk, turned to each other: [x, z] twice, their poses and figures. */
const pair = (a, b, pa, pb, fa, fb) => { const y = Math.atan2(a[0] - b[0], a[1] - b[1]); return [[...a, y, pa, fa], [...b, y + Math.PI, pb, fb]]; };
/** An open box grown by d on every side. */
const grown = (min, max, d) => ({min: min.map((v) => v - d), max: max.map((v) => v + d)});

/** The ground's fall below the city's tangent plane at (x, z). */
const drop = (x, z) => R_P + CITY_Y - Math.sqrt((R_P + CITY_Y) ** 2 - x * x - z * z);

function buildCity(rng) {
  const P = new Place('city', 'Город Каскад');
  const Y = CITY_Y;

  const models = {};
  /** One more copy of a Blender mass: [x, y, z, yaw, scale x, y, z]. */
  const put = (name, x, y, z, yaw = 0, s = [1, 1, 1]) => (models[name] ??= []).push([r2(x), r2(y), r2(z), r3(yaw), r3(s[0]), r3(s[1]), r3(s[2])]);

  // --- the rift's walls: modules 200 m long set along the line of the bed's edge ---
  const NEAR = 2800;
  const inCity = (x, z) => Math.hypot(x, z) < FLAT_R - 100;
  let nWall = 0;
  const pads = [];
  for (const line of contours(bedEdge, 0.6, -FLAT_R, -FLAT_R, FLAT_R, FLAT_R, 20, inCity)) {
    const pts = simplify(line, 1.5);
    // Walk the line in steps of 200 m along it; a module takes the chord.
    const at = [0];
    for (let i = 1; i < pts.length; i++) at.push(at[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const L = at[at.length - 1];
    const point = (s) => { let i = 1; while (i < pts.length - 1 && at[i] < s) i++; const f = (s - at[i - 1]) / Math.max(1e-6, at[i] - at[i - 1]); return [lerp(pts[i - 1][0], pts[i][0], f), lerp(pts[i - 1][1], pts[i][1], f)]; };
    // Corners first: the wall breaks there, so the steps start anew at each.
    const breaks = [0];
    for (let i = 1; i < pts.length - 1; i++) {
      const a = Math.atan2(pts[i][1] - pts[i - 1][1], pts[i][0] - pts[i - 1][0]), b = Math.atan2(pts[i + 1][1] - pts[i][1], pts[i + 1][0] - pts[i][0]);
      let turn = Math.abs(b - a); if (turn > Math.PI) turn = 2 * Math.PI - turn;
      if (turn > 0.22 && at[i] - breaks[breaks.length - 1] > 30) { breaks.push(at[i]); if (Math.hypot(...pts[i]) < NEAR) put('rift_pier', pts[i][0], Y - drop(...pts[i]), pts[i][1], a); }
    }
    breaks.push(L);
    for (let q = 0; q + 1 < breaks.length; q++) {
      const len = breaks[q + 1] - breaks[q], n = Math.max(1, Math.round(len / 200));
      for (let i = 0; i < n; i++) {
        const a = point(breaks[q] + len * i / n), b = point(breaks[q] + len * (i + 1) / n);
        const c = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (l < 6) continue;
        // The module's z looks into the rift: down the ground's slope.
        let nx = -(b[1] - a[1]) / l, nz = (b[0] - a[0]) / l;
        if (cityGround(c[0] + nx * 14, c[1] + nz * 14) > cityGround(c[0] - nx * 14, c[1] - nz * 14)) { nx = -nx; nz = -nz; }
        const yaw = Math.atan2(nx, nz), y = Y - drop(...c), far = Math.hypot(...c) > NEAR;
        put(far ? 'rift_far' : ['rift_a', 'rift_b', 'rift_c', 'rift_d'][Math.floor(rng() * 4)], c[0], y, c[1], yaw, [l / 200 + 0.01, 1, 1]);
        const strelka = c[0] > -210 && c[0] < 700 && Math.abs(c[1]) < 199;
        if (!strelka && !far) put('rift_lip', c[0], y, c[1], yaw, [l / 200 + 0.01, 1, 1]);
        if (!far && l > 150 && !strelka) pads.push([c[0], c[1], nx, nz, yaw]);
        nWall++;
      }
    }
  }

  // --- the strelka: the raised rock between the arms, its tip over the place where they meet ---
  const tipX = -100;
  const SX1 = 340;
  P.solid('quay', [tipX, BED - 20, -100], [SX1, Y, 100], {id: 'city_strelka', hidden: true});
  // Drawn a little lower and with the holes the walk looks into (the shaft, the engine hall): only the picture, the body stands on the box above.
  const sight = [HUB.sight.shaft, HUB.sight.engine].map(([x0, y0, z0, x1, y1, z1]) => grown([x0, Y + y0, z0], [x1, Y + y1, z1], 1.4));
  for (const b of carveBlock({min: [tipX, BED - 20, -100], max: [SX1, Y - 1.2, 100]}, sight)) P.solid('quay', b.min, b.max);
  // The berth hangs off the strelka over the drop: a deck between two working walls, open to the west.
  const box6 = (kind, [x0, y0, z0, x1, y1, z1], extra = {}) => P.solid(kind, [x0, Y + y0, z0], [x1, Y + y1, z1], {hidden: true, ...extra});
  const BERTH = HUB.berth;
  box6('pier', BERTH.deck, {id: 'city_pier'});
  box6('mass', BERTH.north, {id: 'city_berth_n'});
  box6('mass', BERTH.south, {id: 'city_berth_s'});
  const padC = [-136, Y, 0];
  P.pad('city_pad_1', padC, PAD, 'Площадка 1', {number: '1', open: true});
  P.floor('city_pier_deck', BERTH.deck[0], BERTH.deck[2], BERTH.deck[3], BERTH.deck[5], Y);
  P.floor('city_strelka_deck', tipX, -100, SX1, 100, Y);

  // ================= the hab tower «Жилой блок 7» and the apartment =================
  const T = TOWER7;
  // The rooms of the walk, in the place's metres: open boxes in the tower and in the strelka's body.
  const hub = HUB.rooms.map((r) => ({...r, min: [r.box[0], Y + r.box[1], r.box[2]], max: [r.box[3], Y + r.box[4], r.box[5]]}));
  // The stops of the line: the same box at each, its middle at the stop's point, its edge beside the car.
  const lineWay = createLine(LINE), lineTrack = Array.from({length: Math.floor(lineWay.length / 10)}, (_, i) => lineWay.pose(i * 10).p);
  const stops = lineWay.stops.map((q) => {
    const p = lineWay.pose(q.s).p, at = [r2(p[0]), r2(p[1]), r2(p[2] - STOP.edge)];
    const put6 = ([x0, y0, z0, x1, y1, z1]) => ({min: [x0 + at[0], y0 + at[1], z0 + at[2]], max: [x1 + at[0], y1 + at[1], z1 + at[2]]});
    return {id: q.id, name: q.name, exit: q.exit, side: q.side, at, box: put6, rooms: STOP.rooms.map((r) => ({...r, ...put6(r.box)})), inside: q.id === 'home'};
  });
  // The stop at the port stands in the strelka's side: its rooms are cut out of the rock with the walk's.
  hub.push(...stops.filter((q) => q.inside).flatMap((q) => q.rooms.map((r) => ({...r, id: `stop_${q.id}_${r.id}`}))));
  const up = ([x0, y0, z0, x1, y1, z1]) => ({min: [x0, FY + y0, z0], max: [x1, FY + y1, z1]});
  const flat = HOME.rooms.map((r) => ({...r, ...up(r.box)}));
  for (const r of flat) if (!r.door && r.dress !== false) P.room(`city_${r.id}`, r.kind, r.min, r.max, r.name ? {name: r.name} : {});
  for (const r of hub) if (!r.door && r.dress !== false) P.room(`city_${r.id}`, r.kind ?? 'passage', r.min, r.max, r.name ? {name: r.name} : {});
  // Below, the walls of the walk's rooms stand behind the colliders: the tower is drawn clear of them.
  for (const b of carveBlock({min: [T.x0, Y, T.z0], max: [T.x1, Y + 8, T.z1]}, hub)) P.solid('mass', b.min, b.max, {hidden: true});
  for (const b of carveBlock({min: [T.x0, Y, T.z0], max: [T.x1, Y + 8, T.z1]}, hub.map((r) => grown(r.min, r.max, 1.2)))) P.solid('hab', b.min, b.max, {style: 'hab7'});
  // Above, the flat's works stand behind its colliders too; the tower's face stays whole round the windows.
  const over = {min: [T.x0, Y + 8, T.z0], max: [T.x1, Y + T.h, T.z1]};
  for (const b of carveBlock(over, [...flat, ...hub])) P.solid('mass', b.min, b.max, {hidden: true});
  const works = flat.map((r) => { const g = grown(r.min, r.max, 1.25); g.max[0] = Math.min(g.max[0], 65.55); return g; });
  for (const b of carveBlock(over, [...works, ...Object.values(HOME.openings).map(up), ...hub])) P.solid('hab', b.min, b.max, {style: 'hab7'});
  // Crown of the tower: a set-back top with a lit name band.
  P.solid('hab', [T.x0 + 5, Y + T.h, T.z0 + 5], [T.x1 - 5, Y + T.h + 10, T.z1 - 5], {id: 'city_hab_top', style: 'lv_dark'});
  // The panes of the flat's window and of the lift hall's.
  for (const [id, k] of [['city_apartment_window', 'window'], ['city_hall_window', 'hall_window']]) {
    const [, y0, z0, , y1, z1] = HOME.openings[k];
    P.solid('glass', [65.86, FY + y0, z0], [65.9, FY + y1, z1], {id});
  }
  for (const r of flat) P.floor(`city_${r.id}_floor`, r.min[0], r.min[2], r.max[0], r.max[2], FY);
  for (const t of HOME.things) { const b = up(t.box); P.solid('thing', b.min, b.max, {hidden: true}); }
  const at = ([x, y, z]) => [x, FY + y, z], leaf = up(HOME.door.leaf), W = HOME.wake;
  const home = {
    tower: {min: [T.x0, Y, T.z0], max: [T.x1, Y + T.h, T.z1]},
    fy: FY,
    door: {...leaf, panel: at(HOME.door.panel), facing: [0, 0, -1]},
    coffee: at(HOME.coffee),
    cup: at(HOME.cup),
    screen: {pos: at(HOME.screen.pos), facing: [0, 0, -1], w: HOME.screen.w, h: HOME.screen.h},
    // Waking: lying on the bed, the head at its west end, the eyes toward the window.
    wake: {...W, lie: at(W.lie), sit: at(W.sit), stand: at(W.stand)},
    // The day's first steps, for the bots: window, coffee, door, lift.
    paths: HOME.paths,
    lift: {car: [LIFT.x0, LIFT.z0, LIFT.x1, LIFT.z1], pass: [65.5, -69, 66, -66.4], floors: [Y, FY], names: ['Двор 7 · выход', 'Квартиры · 120 м'], speed: 7, start: 1, rails: [67.4, -69.9, 68.2, -65.5]},
    // The walk out: bed → door → corridor → the lift car (at the top), and
    // from the car at the bottom → the house's hall → the door to the court.
    walk_up: [[W.stand[0], W.stand[2]], ...HOME.paths.kitchen, ...HOME.paths.door, ...HOME.paths.lift],
    walk_down: [[67.8, -67.7], [65, -67.7], [49.5, -67.2], [47, -64.5], [47, -52], [47, -48.6], HUB.walk[0]],
  };
  // The strelka's body: filled boxes with the rooms cut out of them.
  for (const [x0, y0, z0, x1, y1, z1] of HUB.blocks) for (const b of carveBlock({min: [x0, Y + y0, z0], max: [x1, Y + y1, z1]}, hub)) P.solid('mass', b.min, b.max, {hidden: true});
  const before = P.solids.length;
  for (const q of stops) {
    const open = q.rooms, id = `city_stop_${q.id}`;
    for (const b of [...STOP.blocks, ...(q.inside ? [] : [STOP.body])].map(q.box)) for (const c of carveBlock(b, open.concat(q.inside ? hub : []))) P.solid('mass', c.min, c.max, {hidden: true});
    if (!q.inside) for (const r of open) if (!r.door) P.room(`${id}_${r.id}`, r.kind, r.min, r.max, {name: `${r.name} · ${q.name}`});
    P.floor(`${id}_floor`, q.at[0] - 24, q.at[2], q.at[0] + 17, q.at[2] + 7.2, q.at[1]);
    // The glass before the cars, with a gap at each door (the doors: src/tram.mjs), and the wall over them.
    const cuts = [-17.6, ...STOP.doors.flatMap((x) => [x - STOP.door_w / 2, x + STOP.door_w / 2]), 17.6];
    for (let i = 0; i < cuts.length; i += 2) { const b = q.box([cuts[i], 0, -0.06, cuts[i + 1], STOP.door_h, 0.02]); P.solid('glass', b.min, b.max, {id: `${id}_glass_${i / 2}`, hidden: true}); }
    { const b = q.box([-17.6, STOP.door_h, -0.06, 17.6, 5.5, 0.02]); P.solid('glass', b.min, b.max, {hidden: true}); }
    for (const t of [...STOP.things, ...STOP.lookout]) { const b = q.box(t.box); P.solid('thing', b.min, b.max, {hidden: true}); }
    // Where nothing is behind the stop its way out is a shut door.
    if (!q.inside) { const b = q.box([11.4, 0, 6.42, 15.2, 3.4, 6.6]); P.solid('mass', b.min, b.max, {hidden: true}); }
  }
  // The stops hang on the line, level with the cars: the ground's curve is not theirs.
  const level = new Set(P.solids.slice(before));
  // What stands in the rooms and on the berth's deck.
  for (const t of [...HUB.things, ...HUB.berth_things]) box6('thing', t.box);
  P.solid('glass', [HUB.sight.window[0], Y, -21.6], [HUB.sight.window[3], Y + 5, -21.2], {id: 'city_engine_window', hidden: true});
  P.terminal('city_rent', 'rent', [53.7, Y + 1.3, -44], [-1, 0, 0], 'Аренда');
  // The contract board in Терминал 1, facing the people who come in.
  const board = {x0: -62, x1: -57.5, z0: -12.2, z1: -11};
  P.solid('kiosk', [board.x0, Y, board.z0], [board.x1, Y + 3.9, board.z1], {id: 'city_board', style: 'board'});
  P.terminal('city_contracts', 'contracts', [(board.x0 + board.x1) / 2, Y + 1.3, board.z0 - 0.15], [0, 0, -1], 'Доска контрактов');
  P.terminal('city_shop', 'shop', [-8, Y + 1.2, -22.15], [0, 0, -1], 'Магазин');
  // Cargo lift for Площадка 1, by the ship's tail.
  P.terminal('city_cargo', 'cargo', [padC[0] + PAD[0] / 2 + 6, Y, 11], [0, 0, -1], 'Грузовой лифт · Площадка 1', {platform: [8, 6]});

  // --- where the day starts, and the first build's start by the ship (kept for the debugger) ---
  const oldSpawn = [-105, Y + 1.8, -14];
  const spawn = [home.wake.stand[0], FY + 1.8, home.wake.stand[2]];
  const walk = HUB.walk;
  const rail = (id, a, b) => P.solid('railing', a, b, {id});

  // Two hangars on the strelka's south quay, gates over the south arm.
  const hz = 100 - HANGAR.d;
  for (const [n, cx] of [[1, 2], [2, 72]]) {
    const id = `city_hangar_${n}`;
    hangarShell(P, id, cx, Y, hz);
    hangarRecord(P, id, n, cx, Y, hz, {name: `Ангар А${n}`, label: `А${n}`});
    P.pad(`city_hangar_${n}_pad`, [cx, Y, hz + HANGAR.d / 2 + 1], PAD, `Ангар А${n}`, {number: `А${n}`, hangar: id});
    hangarBay(P, id, cx, Y, hz, {open: ['back'], name: `А${n}`, cargo: `city_cargo_h${n}`, repair: n === 1 ? 'city_repair' : null});
  }
  rail('city_rail_s2', [2 + 28, Y, 99.8], [72 - 28, Y + 1.1, 100]);
  const holes = buildStorey(P);

  // ================= the strelka's buildings over the rooms =================
  for (const b of MASSES.strelka) box6('mass', b);
  put('strelka', 0, Y, 0);
  P.solid('mast', [-68.6, Y + 94, -74.6], [-67.4, Y + 118, -73.4], {style: 'mast'});

  // The metro: an elevated line from the spaceport down the boulevard to the
  // tower, over the roofs, on pillars every 36 m.
  P.solid('metro', [METRO.x0, METRO.y - 1.4, METRO.z - 2.4], [METRO.x1, METRO.y, METRO.z + 2.4], {id: 'city_metro_beam', style: 'metro'});
  for (let x = METRO.x0 + 6; x < METRO.x1; x += 36) {
    if (cityGround(x, METRO.z) < Y - 0.05) continue;
    P.solid('metro', [x - 1, Y + 8, METRO.z - 1], [x + 1, METRO.y - 1.4, METRO.z + 1], {style: 'metro'});
  }
  // The station «Терминал 1» over the street end, by the hall.
  P.solid('metro', [-18, METRO.y - 0.6, -12], [44, METRO.y - 0.2, 0], {id: 'city_metro_platform', style: 'metro'});
  P.solid('metro', [-18, METRO.y + 5.2, -13], [44, METRO.y + 5.8, 1], {id: 'city_metro_canopy', style: 'lv_dark'});

  // ================= the masses =================
  const steam = [], nav = [];
  /** A copy of a mass of masses.json with its colliders; quarter turns only. `cover`: keep the works off its foot. */
  const cover = [];
  const mass = (name, x, z, quarter = 0, s = 1, sy = s) => {
    const c = [1, 0, -1, 0][quarter], n = [0, 1, 0, -1][quarter];
    const boxes = MASSES[name].map(([x0, y0, z0, x1, y1, z1]) => {
      // Yaw about y by a quarter turn, as three.js turns: x' = c·x + n·z, z' = −n·x + c·z.
      const X = [c * x0 + n * z0, c * x1 + n * z1], Z = [-n * x0 + c * z0, -n * x1 + c * z1];
      return [Math.min(...X) * s, y0 * sy, Math.min(...Z) * s, Math.max(...X) * s, y1 * sy, Math.max(...Z) * s];
    });
    for (const b of boxes) P.solid('mass', [x + b[0], Y + b[1], z + b[2]], [x + b[3], Y + b[4], z + b[5]], {hidden: true});
    put(name, x, Y - drop(x, z), z, quarter * Math.PI / 2, [s, sy, s]);
    const top = Math.max(...boxes.map((b) => b[4]));
    const foot = [Math.min(...boxes.map((b) => b[0])), Math.min(...boxes.map((b) => b[2])), Math.max(...boxes.map((b) => b[3])), Math.max(...boxes.map((b) => b[5]))];
    cover.push([x + foot[0], z + foot[1], x + foot[2], z + foot[3]]);
    // Red lights at the corners of the highest volume, a plume over some.
    const hi = boxes.find((b) => b[4] === top);
    if (top > 380) for (const [a, b] of [[0, 2], [3, 2], [0, 5], [3, 5]]) nav.push([x + hi[a], Y - drop(x, z) + top + 4, z + hi[b], 0, rng()]);
    if (top > 380 && rng() < 0.5) steam.push([r2(x + (hi[0] + hi[3]) / 2 + 20), r2(Y - drop(x, z) + top + 6), r2(z + (hi[2] + hi[5]) / 2), r2(16 + rng() * 18), 1]);
    return {top};
  };
  const land = (x0, z0, x1, z1) => {
    for (let i = 0; i <= 6; i++) for (let j = 0; j <= 6; j++) if (cityGround(lerp(x0, x1, i / 6), lerp(z0, z1, j / 6)) < Y - 0.01) return false;
    return true;
  };
  const free = (name, x, z, quarter, s, gap) => {
    const f = MASSES[name].reduce((a, b) => [Math.min(a[0], b[0]), Math.min(a[1], b[2]), Math.max(a[2], b[3]), Math.max(a[3], b[5])], [9e9, 9e9, -9e9, -9e9]).map((v) => v * s);
    const [w, d] = quarter % 2 ? [Math.max(-f[1], f[3]), Math.max(-f[0], f[2])] : [Math.max(-f[0], f[2]), Math.max(-f[1], f[3])];
    const r = [x - w, z - d, x + w, z + d];
    if (!land(...r)) return false;
    // The port's sky: over the pad, before the hangars' gates, the view from the flat to the gate.
    if (r[2] > -430 && r[0] < 60 && r[3] > -430 && r[1] < 300) return false;
    if (r[2] > -60 && r[0] < 140 && r[3] > 100 && r[1] < 1000) return false;
    if (r[2] > 320 && r[0] < 1600 && r[3] > -360 && r[1] < 340) return false;
    return !cover.some((c) => r[0] - gap < c[2] && r[2] + gap > c[0] && r[1] - gap < c[3] && r[3] + gap > c[1]);
  };

  // The steps and the gate, straight down the street's axis.
  for (const [x0, y0, z0, x1, y1, z1] of MASSES.cascade) P.solid('mass', [x0, Y + y0, z0], [x1, Y + y1, z1], {hidden: true});
  put('cascade', 0, Y, 0);
  cover.push([340, -350, 1500, 320]);
  mass('gate', GATE.x, GATE.z);
  // The great masses round the port, set by hand: near, tall, on every side.
  for (const [name, x, z, q, s, sy] of [
    ['slab', 330, -720, 0, 1, 1.12], ['anvil', -520, -820, 0, 1.15, 1.15], ['comb', 1130, -1480, 0, 1, 1.25], ['slab', -1750, -780, 1, 1.35, 1.35],
    ['comb', 780, 960, 0, 0.95, 1.15], ['slab', -760, 760, 0, 1.05, 1.3], ['anvil', 1500, 2250, 1, 1.4, 1.5], ['comb', -2250, 1240, 1, 1.2, 1.2],
    ['slab', 3250, -260, 1, 1.7, 1.75], ['anvil', 1900, -2550, 0, 1.3, 1.6], ['slab', -300, 1900, 1, 1.3, 1.65], ['comb', -900, -2150, 0, 1.4, 1.7],
  ]) {
    if (!free(name, x, z, q, s, 20)) { console.error(`city: ${name} at ${x},${z} does not fit`); continue; }
    mass(name, x, z, q, s, sy);
  }
  // The middle ring, 2–6 km: the same masses thinner on the ground, some across the rift.
  const kinds = ['slab', 'comb', 'anvil', 'far_a', 'far_b', 'far_c', 'far_c', 'far_a'];
  for (let i = 0; i < 900 && models.slab.length + models.comb.length + models.anvil.length < 40; i++) {
    const a = rng() * Math.PI * 2, r = 1500 + 4600 * Math.sqrt(rng()), x = r * Math.cos(a) + 500, z = r * Math.sin(a);
    const name = kinds[Math.floor(rng() * 3)], q = Math.floor(rng() * 4), s = 0.75 + rng() * 0.6;
    if (free(name, x, z, q, s, 70)) mass(name, x, z, q, s * 1.1, s * (0.5 + 0.55 * rng()));
  }
  // The far field out to the haze.
  for (let i = 0, n = 0; i < 4000 && n < 210; i++) {
    const a = rng() * Math.PI * 2, r = 2200 + 9200 * Math.pow(rng(), 0.6), x = r * Math.cos(a), z = r * Math.sin(a);
    const name = kinds[3 + Math.floor(rng() * 5)], q = Math.floor(rng() * 4), s = 0.9 + rng() * 0.9;
    if (Math.hypot(x, z) < FLAT_R - 700 && free(name, x, z, q, s, 90)) { mass(name, x, z, q, s, 0.35 + 0.75 * rng() * rng() + (rng() < 0.05 ? 0.7 : 0)); n++; }
  }
  // The mains: runs of 800 m modules from the gate out through the city; they stop at the masses they feed.
  for (const [x, z, q, n] of [[2700, 1200, 0, 9], [-1100, -1500, 0, -9], [1500, -2900, 0, 8], [400, 2700, 0, -8], [-3000, 2300, 1, 8], [3900, -900, 1, 7], [-2900, -900, 1, 8], [600, -3700, 1, 7], [4300, 2700, 0, 7]]) {
    for (let i = 0; i < Math.abs(n); i++) {
      const s = i * 800 * Math.sign(n), px = q ? x : x + s, pz = q ? z + s : z, w = q ? [50, 398] : [398, 50];
      if (Math.hypot(px, pz) > FLAT_R - 900 || cover.some((c) => px - w[0] < c[2] && px + w[0] > c[0] && pz - w[1] < c[3] && pz + w[1] > c[1])) continue;
      if (px + w[0] > -500 && px - w[0] < 1600 && pz + w[1] > -430 && pz - w[1] < 1000) continue;
      mass('duct', px, pz, q, 1, 1 + 0.25 * Math.sin(x));
      cover.pop(); // the works go on under it
    }
  }
  // Masses and bridges across the rift: the city goes over it and under it.
  const across = (r, s) => { // the point s metres along a rift from its city end, and the way it runs
    const p = r.points.slice().reverse(); if (r.name === 'main') p.reverse();
    for (let i = 1; i < p.length; i++) {
      const l = Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]);
      if (s <= l) return [lerp(p[i - 1][0], p[i][0], s / l), lerp(p[i - 1][1], p[i][1], s / l), Math.atan2(-(p[i][1] - p[i - 1][1]), p[i][0] - p[i - 1][0])];
      s -= l;
    }
    return null;
  };
  /** Colliders of a turned box: it is cut into pieces of at most 50 m, each in its own upright box. */
  const turned = ([x0, y0, z0, x1, y1, z1], x, y, z, yaw) => {
    const nx = Math.ceil((x1 - x0) / 50), nz = Math.ceil((z1 - z0) / 50), c = Math.cos(yaw), s = Math.sin(yaw);
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
      const q = [[i, j], [i + 1, j], [i, j + 1], [i + 1, j + 1]].map(([a, b]) => { const lx = lerp(x0, x1, a / nx), lz = lerp(z0, z1, b / nz); return [x + c * lx + s * lz, z - s * lx + c * lz]; });
      P.solid('mass', [Math.min(...q.map((v) => v[0])), y + y0, Math.min(...q.map((v) => v[1]))], [Math.max(...q.map((v) => v[0])), y + y1, Math.max(...q.map((v) => v[1]))], {hidden: true});
    }
  };
  for (const [k, s, sc] of [[0, 1735, 1], [1, 1900, 1.1], [2, 1450, 1.35], [0, 4300, 1.3], [1, 4600, 1.2], [2, 4200, 1.6]]) {
    const w = RIFTS[k].width / 2 + BANK, a = across(RIFTS[k], s), z = Math.max(1, (w + 16) / 130) * sc;
    for (const b of MASSES.span) turned([b[0] * sc, b[1], b[2] * z, b[3] * sc, b[4] * sc, b[5] * z], a[0], Y, a[1], a[2]);
    put('span', a[0], Y - drop(a[0], a[1]), a[1], a[2], [sc, sc, z]);
    cover.push([a[0] - 330, a[1] - 330, a[0] + 330, a[1] + 330]);
  }
  for (const [k, list] of [[0, [[640, -40], [1080, -4], [2350, -90], [3100, -4]]], [1, [[700, -4], [1250, -70], [2500, -4], [3200, -120]]], [2, [[520, -150], [900, -60], [2050, -4], [2700, -110]]]]) {
    for (const [s, y] of list) {
      const a = across(RIFTS[k], s), z = (RIFTS[k].width + (y > -10 ? 2 * BANK : 0) + 12) / 208;
      turned([-20, -14, -104 * z, 20, 9, 104 * z], a[0], Y + y, a[1], a[2]);
      put('rift_bridge', a[0], Y + y - drop(a[0], a[1]), a[1], a[2], [1, 1, z]);
    }
  }
  // Landing platforms out of the rift's walls, at different depths: the way down has somewhere to land.
  pads.forEach(([x, z, nx, nz, yaw], i) => {
    if (i % 3 !== 1 || Math.hypot(x, z) > 2600) return;
    // Not in the way of the line.
    if (lineTrack.some((p) => { const a = (p[0] - x) * nx + (p[2] - z) * nz, c = Math.abs((p[0] - x) * nz - (p[2] - z) * nx); return a > -10 && a < 100 && c < 56; })) return;
    const y = [-64, -118, -36, -170][i % 4];
    put('rift_pad', x, Y + y, z, yaw, [1, 1, 1]);
    turned([-40, -9, -4, 40, 0, 88], x, Y + y, z, yaw);
  });
  // The works: what lies between the masses near the port, in tiles of 400 m; the far ground is left to the haze.
  let nWorks = 0;
  for (let gz = -5000; gz <= 5000; gz += 400) for (let gx = -5000; gx <= 6200; gx += 400) {
    if (Math.hypot(gx - 500, gz) > 5400) continue;
    const r = [gx - 200, gz - 200, gx + 200, gz + 200];
    if (r[2] > -430 && r[0] < 60 && r[3] > -260 && r[1] < 260) continue;
    // Half tiles fill the edges by the rift and the feet of the masses.
    const parts = land(...r) && !cover.some((c) => r[0] < c[2] && r[2] > c[0] && r[1] < c[3] && r[3] > c[1]) ? [[gx, gz, 1]]
      : [[-100, -100], [100, -100], [-100, 100], [100, 100]].map(([a, b]) => [gx + a, gz + b, 0.5]).filter(([x, z]) => land(x - 98, z - 98, x + 98, z + 98) && !cover.some((c) => x - 98 < c[2] && x + 98 > c[0] && z - 98 < c[3] && z + 98 > c[1]));
    for (const [x, z, s] of parts) {
      const near = Math.hypot(x, z) < 900 ? 0.6 : 1;
      put(Math.hypot(x, z) < 2100 ? ['works_a', 'works_b', 'works_c'][Math.floor(rng() * 3)] : ['works_far_a', 'works_far_b'][Math.floor(rng() * 2)], x, Y - drop(x, z), z, Math.floor(rng() * 4) * Math.PI / 2, [s, near * (0.8 + rng() * 0.8), s]);
      P.solid('mass', [x - 196 * s, Y - 10, z - 196 * s], [x + 196 * s, Y + 38 * near, z + 196 * s], {hidden: true});
      nWorks++;
    }
  }

  // The ground curves away under the tangent frame: sink every box far from
  // the centre to the ground under it (the apartment's tower is near the
  // centre: less than 0.01 m).
  for (const so of P.solids) {
    if (level.has(so)) continue;
    const cx = (so.min[0] + so.max[0]) / 2, cz = (so.min[2] + so.max[2]) / 2;
    const d = drop(cx, cz);
    if (d < 0.05) continue;
    const far = Math.max(...[[so.min[0], so.min[2]], [so.max[0], so.min[2]], [so.min[0], so.max[2]], [so.max[0], so.max[2]]].map(([x, z]) => drop(x, z)));
    so.min[1] = r2(so.min[1] - d - (so.min[1] >= Y - 0.01 ? far - d + 0.2 : 0));
    so.max[1] = r2(so.max[1] - d);
  }

  // ================= life and light (drawn by the page) =================
  // Steam along the walk: the food stall, the shaft, the passages, the berth.
  for (const [x, y, z, s] of [[51.6, 2.6, -33.4, 0.5], [2, 0.1, -45.2, 0.7], [8.5, -3, -34, 1.6], [-26.9, 0.1, -29.2, 0.6], [-157, 0.2, 14, 1.2], [-112, 0.2, -22.6, 0.9], [90, 12, -30, 3], [200, 8, -20, 3.4], [250, 8, 95, 3]]) steam.push([x, Y + y, z, s, 2]);
  P.decor.push(
    {kind: 'masses', file: 'city', list: models},
    {kind: 'gate', x: GATE.x, z: GATE.z, name: [GATE.x - 246, Y + 1015, GATE.z]},
    {kind: 'rift', bed: BED, y: Y},
    {kind: 'steam', list: steam},
    {kind: 'navlights', list: nav.map((n) => n.map(r2))},
    {kind: 'metro', x0: METRO.x0, x1: METRO.x1, z: METRO.z, y: METRO.y, stations: [[-18, 44], [268, 330]]},
    {kind: 'traffic', lanes: [
      // Through the gate, along the decks, over the port, and down in the rift.
      {c: [GATE.x, 0], r: [1100, 130], y: Y + 470, n: 16, v: 52},
      {c: [GATE.x, 0], r: [1500, 210], y: Y + 690, n: 14, v: -60},
      {c: [900, -10], r: [820, 250], y: Y + 215, n: 14, v: 40},
      {c: [-900, 35], r: [560, 70], y: Y - 95, n: 14, v: 42},
      {c: [-900, 35], r: [600, 95], y: Y - 205, n: 14, v: -48},
      {c: [250, -199], r: [330, 40], y: Y - 130, n: 7, v: 34},
      {c: [250, 199], r: [330, 40], y: Y - 160, n: 7, v: -34},
      {c: [-20, -30], r: [420, 240], y: Y + 330, n: 8, v: 44},
    ]},
    // The hub first: the people take its light.
    {kind: 'kit', name: 'hub', y: Y, cut: [tipX, -100, SX1, 100]},
    {kind: 'people', y: Y, kit: 'hub', stand: [
      // the house, the court with its noodle stall
      [51.4, -63.84, 0, 'sit', 'woman'], [48.55, -56.4, -1.57, 'work', 'coat'],
      [51, -36.95, 3.1, 'lean', 'docker'], [52.4, -36.9, 3.25, 'work', 'traveller'], [51.8, -34.9, 0.05, 'work', 'mechanic'],
      ...pair([41.7, -36.3], [42.6, -35.5], 'talk', 'folded', 'stoker', 'clerk'), [48.18, -39.7, -1.57, 'sit', 'traveller'], [45.4, -36.62, 3.14, 'sit', 'docker'],
      // the passage, the shaft
      [31.1, -43.2, 0, 'work', 'woman'], [27.1, -38.86, 0, 'sit', 'mechanic'],
      [4.36, -35.3, -1.57, 'lean', 'docker'], [4.38, -34.2, -1.45, 'lean', 'coat'], [12.66, -31, 1.57, 'lean', 'stoker'], [13.3, -23.7, -1.57, 'work', 'mechanic'], ...pair([2.2, -23.4], [3.1, -23.9], 'talk', 'tablet', 'docker', 'clerk'),
      // on the way to the trains
      [58.3, -88.4, -1.57, 'folded', 'woman'], [60.3, -77.4, 1.5, 'lean', 'stoker'],
      // the shop, the crossing
      [-9.6, -22.55, 3.1, 'work', 'coat'], [-6.6, -20.6, 0, 'folded', 'woman'], [-18.6, -27.68, 3.14, 'sit', 'stoker'], [-22.9, -23.45, 3.14, 'work', 'traveller'],
      ...pair([-27.2, -13], [-28.1, -12.2], 'folded', 'talk', 'docker', 'mechanic'),
      // the terminal
      [-62, -20.42, 0, 'lean', 'traveller'], [-60.9, -20.42, 0.1, 'lean', 'woman'], [-54.09, -19.87, 0, 'sit', 'coat'], [-53.43, -19.87, 0, 'sit', 'clerk'], [-48.81, -19.87, 0, 'sit', 'docker'], [-72.09, -19.87, 0, 'sit', 'traveller'],
      [-43.3, -12.75, 3.14, 'work', 'coat'], [-41.6, -13.6, 3.0, 'tablet', 'traveller'], [-60.4, -13.7, 3.1, 'folded', 'docker'], ...pair([-70.4, -13.2], [-69.4, -13.5], 'talk', 'stand', 'clerk', 'stoker'),
      [-84.2, -14.5, 1.1, 'folded', 'stoker'],
      // the service way, the berth
      [-31.9, 20.5, 1.57, 'work', 'mechanic'],
      [-109.6, -1.4, -1.5, 'tablet', 'docker'], [-105.6, 6.4, 1.6, 'work', 'stoker'], ...pair([-112.6, 16.4], [-111.6, 17.1], 'talk', 'folded', 'docker', 'mechanic'), [-141, 22.6, 3.1, 'work', 'mechanic'],
    ], walk: [
      {a: [59.6, -94], b: [59.6, -72.4], n: 1, v: 1.3}, {a: [36, -40.4], b: [17, -40.4], n: 2, v: 1.25}, {a: [1.3, -41], b: [1.3, -29], n: 1, v: 1.2}, {a: [-2, -26.5], b: [-25, -26.5], n: 2, v: 1.3},
      {a: [-37, -18], b: [-79, -18], n: 3, v: 1.3}, {a: [-79, -14.7], b: [-37, -14.7], n: 2, v: 1.35}, {a: [-31.6, -8], b: [-31.6, 10], n: 1, v: 1.3},
    ]},
    // The line: its stops first (their people take the stop's light), then the way and the cars.
    ...stops.map((q) => ({kind: 'kit', name: 'stop', at: q.at, hide: q.inside ? ['body', 'shut'] : [], words: {stop: q.name, exit: q.exit}})),
    ...stops.map((q, i) => ({kind: 'people', y: q.at[1], at: q.at, stand: (i ? [
      [-20.6, .62, 0, 'lean', 'traveller'], [-2.4, 5.98, 0, 'sit', 'stoker'], [2.9, 5.98, 0, 'sit', 'woman'], [-9.2, 4.9, 3.1, 'work', 'docker'], [9.6, 3.0, 0.4, 'tablet', 'clerk'],
    ] : [
      [-21.2, .62, 0, 'lean', 'coat'], [-19.9, .62, .15, 'lean', 'woman'], [-1.0, 5.98, 0, 'sit', 'traveller'], [1.6, 5.98, 0, 'sit', 'docker'], [-13.6, 6.0, 0, 'sit', 'clerk'], [-6.6, 2.2, .3, 'folded', 'mechanic'], [6.4, 2.4, -.2, 'tablet', 'coat'],
    ]).map(([x, z, ...r]) => [r2(x + q.at[0]), r2(z + q.at[2]), ...r]), walk: []})),
    {kind: 'line', ...LINE, stops: LINE.stops.map((s, i) => ({...s, origin: stops[i].at})), stop: {doors: STOP.doors, w: STOP.door_w, h: STOP.door_h, edge: STOP.edge, boards: STOP.boards, map: STOP.map}},
    {kind: 'billboards', list: [
      {id: 'rings', pos: [30, Y + 40, 5.6], facing: [0, 0, -1], w: 24, h: 6},
      {id: 'water', pos: [-2, Y + 52, 5.6], facing: [0, 0, -1], w: 16, h: 8},
      {id: 'vector', pos: [154, Y + 56, -56.4], facing: [0, 0, 1], w: 28, h: 9},
      {id: 'granit', pos: [263, Y + 80, -56.4], facing: [0, 0, 1], w: 30, h: 10},
      {id: 'shift', pos: [162, Y + 46, 8.4], facing: [0, 0, -1], w: 22, h: 8},
    ]},
    {kind: 'apartment', ...home},
    // The neighbours on the flat's floor: in the lift hall and in the corridor.
    {kind: 'people', y: FY, kit: 'home', stand: [
      [61.1, -64.74, 3.14, 'sit', 'woman'], [65.0, -65.7, 1.45, 'lean', 'coat'], [49.4, -66.86, 1.2, 'folded', 'stoker'],
    ], walk: [{a: [44, -67.4], b: [56, -67.4], n: 1, v: 1.2}]},
    {kind: 'waysign', pos: [39, Y + 3.2, -41.5], facing: [1, 0, 0], hang: true, lines: [['↑', 'Космопорт · Площадка 1 · 170 м'], ['↑', 'Магазин · Контракты']]},
    {kind: 'waysign', pos: [2.5, Y + 3.2, -36], facing: [0, 0, -1], hang: true, lines: [['→', 'Терминал 1 · Площадка 1'], ['→', 'Магазин · Ангары А1 А2']]},
    {kind: 'waysign', pos: [-32.9, Y + 3.3, -16], facing: [1, 0, 0], hang: true, lines: [['↑', 'Площадка 1 · выход к судам'], ['↑', 'Доска контрактов'], ['←', 'Ангары А1 А2']]},
  );
  console.error(`city: ${nWall} rift modules, ${nWorks} tiles of works, ${Object.entries(models).map(([k, v]) => `${k} ${v.length}`).join(', ')}; ${P.solids.length} solids`);
  return {P, spawn, walk, oldSpawn, home, holes};
}

// ---------- the main station ----------

/**
 * Berth Д1 of the main station, the showcase's one finished berth (stage 3,
 * 22.12; Alex: «станцию надо доделать нормально», a «вау-фактор»): the lit
 * approach corridor, the pad's pylons with floodlights, the control tower,
 * the freight lift's portal, the glass of the way to the vestibule and of the
 * gallery over the planet. Every mass is a solid (ships and bodies collide
 * with it), drawn by the page's dock.mjs (hidden here); the rooms and the
 * things on the deck are models/dock.json. The decor entry carries what has
 * no collision: the approach corridor, the lamps. As in Star Citizen (Port Tressler, Everus Harbor): the
 * dispatcher gives the pad, its lights turn green, rings lead you in.
 */
function berthD1(P) {
  const S = (kind, id, a, b, extra = {}) => P.solid(kind, a, b, {id, hidden: true, ...extra});
  // The glass of the way and of the gallery (their bones: models/make_dock.py).
  const [tube, bay] = ['tube', 'bay'].map((id) => DOCK.rooms.find((r) => r.id === id).box);
  S('glass', 'station_d1_walk_glass_w', [-3.05, 0, tube[2]], [-2.95, 3.4, -24]);
  S('glass', 'station_d1_walk_glass_e', [2.95, 0, tube[2]], [3.05, 3.4, -24]);
  S('glass', 'station_d1_walk_roof', [-3.1, 3.4, tube[2]], [3.1, 3.7, -24]);
  const G = {x0: bay[0], x1: bay[3], z0: -38.6, z1: bay[5], h: bay[4]};
  S('deck', 'station_d1_gallery_deck', [G.x0, -0.8, G.z0], [G.x1, 0, G.z1]);
  S('glass', 'station_d1_gallery_glass_s', [G.x0, 0, G.z1 - 0.1], [G.x1, G.h, G.z1 + 0.1]);
  S('glass', 'station_d1_gallery_glass_e', [G.x1 - 0.1, 0, G.z0], [G.x1 + 0.1, G.h, G.z1]);
  S('glass', 'station_d1_gallery_glass_w', [G.x0 - 0.1, 0, G.z0], [G.x0 + 0.1, G.h, G.z1]);
  S('glass', 'station_d1_gallery_roof', [G.x0, G.h, G.z0], [G.x1, G.h + 0.4, G.z1]);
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
  // The approach corridor: gates on the glide path from 1.3 km out down to the
  // point over the pad where the ship stops (0, 24, 0); the slope of the
  // route's approach (0, 120, 260). Not solids: ships fly through.
  const corridor = {from: [0, 24, 0], slope: 0.37, z0: 90, step: 80, n: 16, w: 44, h: 26};
  return {
    kind: 'dock', pad: 'station_pad_1', number: 'Д1',
    corridor, pylons,
    tower: T,
    gallery: G,
    walkway: {x0: -3, x1: 3, z0: tube[2], z1: -24, h: 3.4},
    panes: DOCK.sight.panes,
    lift: {x: 22.5, z0: 6.2, z1: 13.8, h: 6.4},
    names: {lift: 'ГРУЗОВОЙ ЛИФТ · Д1', tower: 'ДИСПЕТЧЕРСКАЯ'},
  };
}

/** The line in the ring without its points: the page finds them itself (src/ring.mjs). */
const {halt: _halt, stops: _stops, ...LINE2} = RING.line;

function buildStation(rng) {
  const P = new Place('station', 'Главная станция');
  // Д1: the open pad at the frame origin, on its own platform out over space.
  // Its plates and the things on it are drawn by the kit (models/make_dock.py): here the hull under them.
  P.solid('deck', [-26, -3, -24], [26, 0, 26], {id: 'station_d1_deck', hidden: true});
  P.solid('deck', [-26, -3, -24], [26, -0.75, 26]);
  P.pad('station_pad_1', [0, 0, 0], PAD, 'Д1', {number: 'Д1', open: true, dock: true});
  P.floor('station_d1_floor', -26, -24, 26, 26, 0);
  P.terminal('station_cargo', 'cargo', [18, 0, 10], [-1, 0, 0], 'Грузовой лифт · Д1', {platform: [8, 6]});
  // The way over the drop, and the ledge along the face of the cargo district.
  P.solid('deck', [-3, -1.5, -38.7], [3, 0, -24], {id: 'station_gangway', hidden: true});
  P.solid('deck', [-300, -3, -60], [300, 0, -40], {id: 'station_apron', hidden: true});
  for (const b of carveBlock({min: [-300, -3, -60], max: [300, 0, -40]}, [{min: [DOCK.face[0], -1.4, -60.1], max: [DOCK.face[3], 0.1, -39.9]}])) P.solid('deck', b.min, b.max);
  P.floor('station_apron_w', -300, -60, DOCK.face[0], -40, 0);
  P.floor('station_ledge_floor', DOCK.face[0], -60, DOCK.face[3], -40, 0);
  P.floor('station_apron_e', DOCK.face[3], -60, 300, -40, 0);
  const rail = (id, a, b, extra) => P.solid('railing', a, b, {id, ...extra});
  // The rails of the way stand inside its glass, the deck's round its edge: all drawn by the kit.
  rail('station_rail_gw_w', [-3, 0, -38.7], [-2.7, 1.1, -24], {hidden: true});
  rail('station_rail_gw_e', [2.7, 0, -38.7], [3, 1.1, -24], {hidden: true});
  rail('station_rail_d1_s', [-26, 0, 25.85], [26, 1.1, 26], {hidden: true});
  rail('station_rail_d1_w', [-26, 0, -24], [-25.85, 1.1, 26], {hidden: true});
  rail('station_rail_d1_e', [25.85, 0, -24], [26, 1.1, 26], {hidden: true});
  rail('station_rail_d1_n1', [-26, 0, -24], [-3, 1.1, -23.85], {hidden: true});
  rail('station_rail_d1_n2', [3, 0, -24], [26, 1.1, -23.85], {hidden: true});
  const dock = berthD1(P);

  // The cargo district: the hangars, and the rooms of the walk inside its body (models/dock.json).
  const H = [[1, -172], [2, -92], [3, 92], [4, 172]];
  const rooms = [];
  for (const [n, cx] of H) {
    const hr = hangarRooms(cx, 0, -100);
    rooms.push(hr.interior, hr.gate);
    // Side door from the hangar to the apron (people, 2 m).
    rooms.push({min: [cx - 24.5, 0, -61.6], max: [cx - 22.5, 2.6, -59.9]});
  }
  const walkRooms = DOCK.rooms.map((r) => ({...r, min: r.box.slice(0, 3), max: r.box.slice(3)}));
  // The line «Виток» (models/ring.json): its halt behind the capsules, its tunnel, the tubes under the belly.
  const ring = createRing(RING), track = createLine(ring.line()), [qx, qy, qz] = QUARTER.at;
  const HALTS = [{origin: [0, 0, -140], yaw: 0}, {origin: [26, qy, qz], yaw: -Math.PI / 2}, {origin: [-26, qy, qz], yaw: Math.PI / 2}].map((h) => ({...h, ...stopPlace(h)}));
  const haltRooms = STOP.rooms.filter((r) => !r.id.startsWith('lookout')).map((r) => ({...r, id: `halt_${r.id}`, ...HALTS[0].box(r.box.slice(0, 3), r.box.slice(3))}));
  walkRooms.push(...haltRooms);
  // Boxes round the way, `l` metres each: [half width, over the floor, under it].
  const along = (from, to, l, half, up, down) => { const out = []; for (let s = from; s < to; s += l) { const P0 = [0, 1, 2].map((i) => track.pose(s + (to - s < l ? to - s : l) * i / 2).p); out.push({min: [0, 1, 2].map((i) => Math.min(...P0.map((p) => p[i])) - (i === 1 ? down : half)), max: [0, 1, 2].map((i) => Math.max(...P0.map((p) => p[i])) + (i === 1 ? up : half))}); } return out; };
  const s0 = track.stops[0].s, reach = (dir, test) => { let s = s0; while (!test(track.pose(s).p)) s += dir; return s; };
  const mouth = [reach(-1, (p) => p[1] < -21), reach(1, (p) => p[1] < -21)], join = [reach(-1, (p) => p[2] < -300), reach(1, (p) => p[2] < -300)], gate = reach(1, (p) => ring.radius(p) < RING.out + 20);
  const tunnel = along(mouth[0], mouth[1], 13, 5.4, 6.4, 5);
  for (const r of walkRooms) if (!r.door) P.room(`station_${r.id}`, r.kind ?? 'passage', r.min, r.max, r.name ? {name: r.name} : {});
  for (const r of walkRooms) P.floor(`station_${r.id}_floor`, r.min[0], r.min[2], r.max[0], r.max[2], 0);
  const pit = {min: DOCK.sight.pit.slice(0, 3), max: DOCK.sight.pit.slice(3)};
  const wide = [...walkRooms, pit].map((r) => grown(r.min, r.max, 1.2));
  const ways = [...wide, ...tunnel];
  const box6 = (b) => ({min: b.slice(0, 3), max: b.slice(3)});
  // The district is drawn clear of the works behind the rooms' walls; the body meets the walls themselves.
  const block = {min: [-300, -14, -260], max: [300, 24, -60]};
  for (const b of carveBlock(block, [...rooms, ...ways, box6(DOCK.face)])) P.solid('district', b.min, b.max);
  for (const b of carveBlock({min: [-30, -14, -112], max: [26, 12, -60]}, walkRooms)) P.solid('mass', b.min, b.max, {hidden: true});
  for (const b of carveBlock({min: [-30, -14, -139.98], max: [26, 12, -112]}, walkRooms)) P.solid('mass', b.min, b.max, {hidden: true});
  // A platform: the glass before the cars, open at each door (the doors: src/tram.mjs), the wall over them.
  const platform = (id, h) => {
    const cuts = [-17.6, ...STOP.doors.flatMap((x) => [x - STOP.door_w / 2, x + STOP.door_w / 2]), 17.6], put = (a, b, o) => { const q = h.box(a, b); P.solid('glass', q.min, q.max, {hidden: true, ...o}); };
    for (let i = 0; i < cuts.length; i += 2) put([cuts[i], 0, -0.06], [cuts[i + 1], STOP.door_h, 0.02], {id: `${id}_glass_${i / 2}`});
    put([-17.6, STOP.door_h, -0.06], [17.6, 5.5, 0.02]);
  };
  platform('station_halt', HALTS[0]);
  for (const t of STOP.things) { const q = HALTS[0].box(t.box.slice(0, 3), t.box.slice(3)); P.solid('thing', q.min, q.max, {hidden: true}); }
  // ---- the quarter «Полночь» in the ring (models/quarter.json): boxes round its rooms, terraces with rails
  {
    const at = (b) => ({min: [b[0] + qx, b[1] + qy, b[2] + qz], max: [b[3] + qx, b[4] + qy, b[5] + qz]}), rooms = QUARTER.rooms.map((r) => ({...r, ...at(r.box)}));
    // Toward the trains the platforms have no wall of the block: panes and doors stand there (the glass of the stops).
    const fronts = rooms.filter((r) => r.id === 'pa' || r.id === 'pw').map(({min, max}) => ({min: [min[0] - 1, min[1], min[2]], max: [max[0] + 1, max[1], max[2]]}));
    for (const b of carveBlock(at(QUARTER.block), [...rooms, ...fronts.map(({min, max}) => (min[0] > 0 ? {min: [max[0] - 1, min[1], min[2]], max} : {min, max: [min[0] + 1, max[1], max[2]]}))])) P.solid('mass', b.min, b.max, {hidden: true});
    for (const r of rooms) {
      if (!r.door) P.room(`station_ring_${r.id}`, r.kind ?? 'passage', r.min, r.max, {name: r.name});
      P.floor(`station_ring_${r.id}_floor`, r.min[0], r.min[2], r.max[0], r.max[2], qy);
      // A terrace hangs before the block: its slab.
      if (r.id.startsWith('look')) P.solid('mass', [r.min[0], qy - 0.9, r.min[2]], [r.max[0], qy, r.max[2]], {hidden: true});
    }
    platform('station_ring_in', HALTS[1]); platform('station_ring_out', HALTS[2]);
    for (const t of QUARTER.things) { const q = at(t.box); P.solid('thing', q.min, q.max, {hidden: true}); }
  }
  // The pit goes deeper than the district: its lower half hangs under it.
  for (const q of DOCK.shell) for (const b of carveBlock(box6(q), [wide.at(-1)])) P.solid('module', b.min, b.max, {style: 'hullg'});
  for (const q of DOCK.module) for (const b of carveBlock(box6(q), walkRooms)) P.solid('mass', b.min, b.max, {hidden: true});
  for (const t of [...DOCK.things, ...DOCK.deck_things, ...DOCK.ledge_things]) P.solid('thing', t.box.slice(0, 3), t.box.slice(3), {hidden: true});
  // Stacks of containers stand along the ledge between the hangars' gates: the way there is a canyon, not a square.
  let stack = 0;
  for (const [a, c] of [[-299, -189.5], [-154.5, -109.5], [-74.5, -36], [36, 74.5], [109.5, 154.5], [189.5, 299]]) {
    for (let q = a; q < c - 5;) {
      const l = Math.min(c - q, 9 + (stack * 7 % 3) * 3), up = [5.2, 2.6, 7.8, 5.2, 7.8, 2.6][stack % 6];
      P.solid('rack', [q, 0, -56 + (stack % 3) * 0.4], [q + l, up, -46 + (stack % 2) * 3], {style: 'containers', seed: 900 + stack});
      q += l + (stack % 4 === 1 ? 1.6 : 0.3);
      stack++;
    }
  }
  for (const [n, cx] of H) {
    P.pad(`station_hangar_${n}_pad`, [cx, 0, -80], PAD, `Док Д${n + 1}`, {number: `Д${n + 1}`, hangar: `station_hangar_${n}`});
    hangarRecord(P, `station_hangar_${n}`, n, cx, 0, -100, {name: `Ангар Д${n + 1}`, label: `Д${n + 1}`, embedded: true});
    hangarBay(P, `station_hangar_${n}`, cx, 0, -100, {open: ['front'], name: `Д${n + 1}`, cargo: `station_cargo_h${n}`, repair: n === 1 ? 'station_repair' : null});
  }
  P.terminal('station_contracts', 'contracts', [-6.75, 1.3, -49], [1, 0, 0], 'Доска контрактов');
  P.terminal('station_shop', 'shop', [10.85, 1.2, -71], [-1, 0, 0], 'Магазин');
  P.terminal('station_rent', 'rent', [-6.75, 1.3, -43.6], [1, 0, 0], 'Аренда');
  P.terminal('station_repair_shop', 'repair', [-19, 1.3, -79.25], [0, 0, 1], 'Цех ремонта');
  const walk = DOCK.walk;
  const spawn = [walk[0][0], 1.8, walk[0][1]];

  // The station-city: two long groups 6 km along x, 600 m clear between
  // them (cargo z −660…−60, civil z −1860…−1260), drawn as articulated
  // module groups in the EVE / Star Citizen manner: a spine tube with ribs,
  // pods with gaps between them, tank clusters, racks, docking arms; the
  // civil side is a row of lit hab towers round a stepped concourse with a
  // ring. Every visible mass is a solid (ships collide with them).
  const GROUPS = {cargo: [-660, -60], civil: [-1860, -1260]};
  // What the ships meet are the plain volumes below; what is seen on them are the modules of models/make_station.py
  // stretched to them: `shell(model, nominal size, volume, turned round)`.
  const shells = {};
  const shell = (name, [w, h, l], a, b, back = false) => (shells[name] ??= []).push(
    [(a[0] + b[0]) / 2, a[1], (a[2] + b[2]) / 2, back ? Math.PI : 0, (b[0] - a[0]) / w, (b[1] - a[1]) / h, (b[2] - a[2]) / l].map((v) => Math.round(v * 1e4) / 1e4));
  const POD = [150, 130, 190];
  const nav = [];      // [x, y, z, colour 0 red 1 green 2 white 3 amber, phase]
  const stencils = []; // big painted numbers on hulls
  const district = {x0: -360, x1: 360};
  // Cargo spine: a tube with warm ribs every 150 m.
  const CS = {y: 10, z: -370, r: 45};
  P.solid('spine', [-3000, CS.y - CS.r, CS.z - CS.r], [3000, CS.y + CS.r, CS.z + CS.r], {id: 'station_cargo_spine', hidden: true, shape: 'cyl_x'});
  const spine = (S, skip) => { for (let x = -3000, i = 0; x < 3000; x += 150, i++) if (x + 150 <= -skip || x >= skip) shell(i % 2 ? 'spine_a' : 'spine_b', [150, 90, 90], [x, S.y, S.z - S.r], [x + 150, S.y + 2 * S.r, S.z + S.r], i % 4 > 1); };
  spine(CS, 0);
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
        P.solid('module', [x0, yb, z0], [x1, yt, z1], {id: `station_cargo_m${pi}${side > 0 ? 's' : 'n'}`, hidden: true});
        shell(['pod_a', 'pod_b', 'pod_c'][(pi + (side > 0 ? 0 : 1)) % 3], POD, [x0, yb, z0], [x1, yt, z1], side < 0);
        // Roof equipment: radiators and boxes.
        const nEq = 1 + Math.floor(rng() * 3);
        for (let k = 0; k < nEq; k++) {
          const ex = x0 + 20 + rng() * (x1 - x0 - 60), ew = 14 + rng() * 24, ez = z0 + 10 + rng() * (z1 - z0 - 50), ed = 12 + rng() * 26;
          if (rng() < 0.5) P.solid('radiator', [ex, yt, ez], [ex + ew, yt + 30 + rng() * 30, ez + 2], {style: 'radiator'});
          else P.solid('box', [ex, yt, ez], [ex + ew, yt + 6 + rng() * 14, ez + ed], {hidden: true});
        }
        // Container racks on some roofs (the cargo colour).
        if (kind > 0.72 && x1 - x0 > 110) P.solid('rack', [x0 + 14, yt, z0 + 12], [x1 - 14, yt + 13, z1 - 12], {style: 'containers', seed: Math.floor(rng() * 1e6)});
        if (side > 0) {
          // The pod's number on a plate of its own.
          const h = 22, cx = (x0 + x1) / 2, cy = yt - 20;
          P.solid('box', [cx - 21, cy - 14, z1 - 6], [cx + 21, cy + 14, z1 + 2], {style: 'district'});
          stencils.push({text: String(pi).padStart(2, '0'), pos: [cx, cy, z1 + 2], facing: [0, 0, 1], h});
        }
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
  P.solid('module', [-330, 24, -270], [330, 150, -100], {id: 'station_district_tower', hidden: true});
  P.solid('box', [-340, 150, -280], [340, 158, -90], {hidden: true});
  shell('front', [1, 1, 1], [-0.5, 0, -0.5], [0.5, 1, 0.5]);
  for (const mx of [-300, -120, 120, 300]) {
    P.solid('mast', [mx - 1.5, 158, -190], [mx + 1.5, 230 + (Math.abs(mx) < 200 ? 50 : 0), -187], {style: 'mast'});
    nav.push([mx, 232 + (Math.abs(mx) < 200 ? 50 : 0), -188.5, 0, mx * 0.001]);
  }
  // The far group: a spine with blind machines on both sides (Alex, 22.12: no
  // towers, no windows), in its middle the heart of the station in the ring.
  const VS = {y: 70, z: -1560, r: 60};
  P.solid('spine', [-3000, VS.y - VS.r, VS.z - VS.r], [3000, VS.y + VS.r, VS.z + VS.r], {id: 'station_civil_spine', hidden: true, shape: 'cyl_x'});
  spine(VS, 200); // the middle is inside the heart
  for (let x2 = -2940; x2 < 3000; x2 += 120) {
    if (Math.abs(x2) < 300 || Math.abs(x2) < RING.wall + 20) continue;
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
      const yb = -40 - rng() * 50, yt = 40 + rng() * 75;
      P.solid('module', [x0, yb, z0], [x1, yt, z1], {id: `station_civil_m${ci}`, hidden: true});
      shell(['pod_a', 'pod_b', 'pod_c'][ci % 3], POD, [x0, yb, z0], [x1, yt, z1], side < 0);
      const zm = (z0 + z1) / 2, t2 = yt - 6;
      if (rng() < 0.2) {
        const mh = 40 + rng() * 60;
        P.solid('mast', [(x0 + x1) / 2 - 1.2, t2 + 6, zm - 1.2], [(x0 + x1) / 2 + 1.2, t2 + 6 + mh, zm + 1.2], {style: 'mast'});
        nav.push([(x0 + x1) / 2, t2 + 8 + mh, zm, 0, rng()]);
      }
    }
  }
  // The concourse: stepped, lit glass bands, the station's tallest point.
  P.solid('module', [-260, -80, -1880], [260, 200, -1262], {id: 'station_concourse', hidden: true});
  shell('concourse', [1, 1, 1], [-0.5, 0, -0.5], [0.5, 1, 0.5]);
  P.solid('module', [-190, 200, -1800], [190, 300, -1340], {hidden: true});
  P.solid('module', [-110, 300, -1680], [110, 360, -1460], {hidden: true});
  P.solid('box', [-116, 360, -1686], [116, 368, -1454], {hidden: true});
  P.solid('mast', [-2, 368, -1572], [2, 470, -1568], {style: 'mast'});
  nav.push([0, 474, -1570, 2, 0]);
  // The ring round the heart: a closed drum 1.2 km across and 300 m wide, a city on its inner side (src/ringcity.mjs).
  // Its hull is a model (make_station.py, `drum`); what ships meet are slabs of it across z, `far`: the body walks inside and never meets them.
  const [ry, rz] = RING.centre, far = {far: true, hidden: true}, SLAB = 22;
  for (let z = -RING.out; z < RING.out - 1; z += SLAB) {
    const near = z < 0 && z + SLAB > 0 ? 0 : Math.min(Math.abs(z), Math.abs(z + SLAB)), mid = Math.abs(z + SLAB / 2), hi = Math.sqrt(Math.max(0, RING.out ** 2 - ((near + mid) / 2) ** 2)), lo = Math.sqrt(Math.max(0, RING.in ** 2 - mid ** 2));
    for (const [a, b] of lo > 12 ? [[lo, hi], [-hi, -lo]] : [[-hi, hi]]) P.solid('ring', [-RING.wall, ry + a, rz + z], [RING.wall, ry + b, rz + z + SLAB], far);
  }
  for (const [a, b] of [[[-15, 360, rz - 15], [15, ry + RING.in + 4, rz + 15]], [[-15, ry - RING.in - 4, rz - 15], [15, -80, rz + 15]], [[-15, ry - 15, -1262], [15, ry + 15, rz + RING.in + 4]], [[-15, ry - 15, rz - RING.in - 4], [15, ry + 15, -1880]]]) P.solid('spoke', a, b, far);
  for (let k = 0; k < 16; k++) for (const sx of [-1, 1]) {
    const a = (k + 0.5) / 16 * Math.PI * 2;
    nav.push([sx * (RING.wall + 3), ry + (RING.out + 6) * Math.cos(a), rz + (RING.out + 6) * Math.sin(a), sx < 0 ? 0 : 1, k / 16]);
  }
  // The tubes of the line under the belly: single ones to the node, then one for both ways.
  for (const b of [...along(join[0], mouth[0], 14, 4.4, 5.8, 4.4), ...along(mouth[1], join[1], 14, 4.4, 5.8, 4.4)]) P.solid('tube', b.min, b.max, far);
  for (const b of along(join[1], gate, 15, 0, 6, 4.8)) P.solid('tube', [-10.4, b.min[1], b.min[2]], [10.4, b.max[1], b.max[2]], far);
  P.solid('tube', [-13, -57, -308], [13, -33, -292], far);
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
    {kind: 'masses', file: 'station', list: shells},
    {kind: 'drum', file: 'station', centre: [0, ry, rz], n: 48, sectors: ['drum_a', 'drum_b', 'drum_c', 'drum_a', 'drum_c'], spokes: {model: 'spoke', at: [0, 90, 180, 270]}},
    {kind: 'navlights', list: nav.map((n) => n.map(r2))},
    {kind: 'stencils', list: stencils.map((s) => ({...s, pos: v2(s.pos), h: r2(s.h)}))},
    {kind: 'lamps', line: [[-298, -41.5], [298, -41.5]], step: 24, h: 4.5, skip: [[-187, -157], [-107, -77], [-36, 36], [77, 107], [157, 187]]},
    {kind: 'waysign', pos: [0, 3.05, -49.6], facing: [0, 0, 1], hang: true, lines: [['↑', 'Зал · Магазин · Цех'], ['→', 'Столовая · Галерея']]},
    {kind: 'waysign', pos: [0, 2.95, -56.2], facing: [0, 0, 1], hang: true, lines: [['←', 'Доки Д2 · Д3'], ['→', 'Доки Д4 · Д5']]},
    {kind: 'waysign', pos: [0, 3.05, -62.9], facing: [0, 0, -1], hang: true, lines: [['↑', 'Причал Д1 · 40 м'], ['↑', 'Столовая · Аренда']]},
    {kind: 'waysign', pos: [6.7, 2.85, -82.6], facing: [0, 0, -1], hang: true, lines: [['↑', 'Зал · Причал Д1 · 60 м'], ['→', 'Цех · Ремонт']]},
    {kind: 'kit', name: 'dock', y: 0},
    {kind: 'people', y: 0, kit: 'dock', stand: [
      // Д1's deck: the marshal, the loaders, the mechanics
      [-9.4, -18.6, 2.6, 'talk', 'docker'], [13.4, 15.6, -0.3, 'folded', 'docker'], [19, 18, 1.2, 'tablet', 'mechanic'], [-14.6, 8.2, 1.57, 'work', 'mechanic'],
      ...pair([-16.2, -11.6], [-15.3, -12.3], 'talk', 'folded', 'docker', 'stoker'), [20.3, -10.6, -1.57, 'work', 'mechanic'],
      // the vestibule, the canteen, the gallery
      [-5.2, -40.55, 0, 'sit', 'traveller'], [-4.2, -40.55, 0.1, 'sit', 'woman'], [5.2, -50.2, 0, 'work', 'coat'], [-3.9, -50.8, 0, 'work', 'clerk'], [-5.2, -49, 1.57, 'folded', 'docker'],
      [17.4, -47.6, 3.14, 'work', 'woman'], [15.6, -45.8, 0, 'work', 'traveller'], [18.9, -45.75, 0.1, 'lean', 'stoker'],
      ...pair([13, -44.55], [13, -43.05], 'sit', 'sit', 'coat', 'clerk'), [20.6, -43.35, 3.14, 'sit', 'mechanic'], [11.4, -48.35, 0.2, 'sit', 'docker'],
      [17.2, -33.8, 3.14, 'sit', 'woman'], [18, -33.8, 3.14, 'sit', 'coat'], [14.2, -33.12, 3.14, 'lean', 'traveller'],
      // the hall, the shop, the workshop
      [5, -69.2, 1.57, 'lean', 'stoker'], [5, -70.3, 1.5, 'lean', 'clerk'], [-1.9, -65.5, 0, 'lean', 'docker'], [-1.9, -78.1, 0, 'work', 'mechanic'], [13, -69.4, 1.57, 'work', 'coat'],
      [10.4, -73.6, -1.57, 'work', 'traveller'], [6, -62.02, 0, 'sit', 'woman'], [-8.9, -66.2, 1.57, 'work', 'docker'], ...pair([-6.2, -76.6], [-5.4, -75.8], 'talk', 'tablet', 'docker', 'clerk'),
      [-19.6, -68.6, 0, 'work', 'mechanic'], [-24.7, -72, 1.57, 'work', 'mechanic'], [-16.6, -70.6, 1.57, 'tablet', 'stoker'],
      // the cabins, the capsules
      [8.6, -96, 1.57, 'sit', 'traveller'], [5, -84.2, -1.4, 'lean', 'coat'], ...pair([-3.6, -105.05], [-3.6, -106.55], 'sit', 'sit', 'stoker', 'woman'), [6.1, -108.7, 0, 'work', 'docker'],
    ], walk: [
      {a: [1.4, -41], b: [1.4, -60], n: 1, v: 1.25}, {a: [-7.6, -65], b: [-7.6, -76], n: 1, v: 1.2}, {a: [7.4, -65], b: [7.4, -77], n: 2, v: 1.25}, {a: [6.4, -82], b: [6.4, -100], n: 2, v: 1.3},
      {a: [-14, -3], b: [-14, 5], n: 1, v: 1.2}, {a: [-1.4, -26], b: [-1.4, -37], n: 1, v: 1.2}, {a: [-7, -58.2], b: [-30, -58.2], n: 1, v: 1.3},
    ]},
    // The trains: the halt, the quarter, the way.
    {kind: 'kit', name: 'halt', at: HALTS[0].origin, words: {stop: 'Грузовой район', exit: 'Причал Д1 · капсулы'}},
    {kind: 'people', y: 0, at: HALTS[0].origin, stand: [
      [-1.0, 5.98, 0, 'sit', 'traveller'], [2.2, 5.98, 0, 'sit', 'woman'], [-13.6, 6.0, 0, 'sit', 'docker'], [-9.4, 4.7, 3.1, 'work', 'coat'], ...pair([-6.2, 2.3], [-5.3, 2.9], 'talk', 'folded', 'stoker', 'docker'), [6.6, 2.4, -0.2, 'tablet', 'coat'], [10.4, 1.9, 0.3, 'stand', 'clerk'],
    ].map(([x1, z1, ...r]) => [x1, r2(z1 - 140), ...r]), walk: [{a: [-15, -136.6], b: [9, -136.6], n: 1, v: 1.2}]},
    {kind: 'kit', name: 'quarter', at: QUARTER.at, ring: 'in'},
    {kind: 'people', y: qy, at: QUARTER.at, ring: 'in', stand: QUARTER.people.stand.map(([x1, z1, ...r]) => [r2(x1 + qx), r2(z1 + qz), ...r]), walk: QUARTER.people.walk.map((w) => ({...w, a: [w.a[0] + qx, w.a[1] + qz], b: [w.b[0] + qx, w.b[1] + qz]}))},
    {kind: 'line', ring: true, ...LINE2, stops: RING.line.stops.map((s, i) => ({...s, origin: HALTS[i].origin, yaw: HALTS[i].yaw})), stop: {doors: STOP.doors, w: STOP.door_w, h: STOP.door_h, edge: STOP.edge, boards: STOP.boards, map: STOP.map}},
    // The controllers in the tower's cab.
    {kind: 'people', y: 17.6, kit: null, stand: [[-30, -17.8, -1.57, 'work', 'clerk'], [-30.1, -13.4, -1.4, 'tablet', 'coat'], [-35.5, -12, 3.1, 'work', 'woman']]},
    dock,
  );
  console.error(`station: ${P.solids.length} solids`);
  return {P, spawn, walk};
}

// ---------- the belt station ----------

const BELT = JSON.parse(readFileSync(resolve(here, '../models/belt.json'), 'utf8'));

function buildBelt(rng) {
  const P = new Place('belt_station', 'Поясная станция');
  // One long hull, 950 × 300 m. Working level y = 0; hangars along its +z face.
  const hull = {min: [-475, -110, -150], max: [475, 30, 150]};
  const B = [[1, -380], [2, -310], [3, -240]];
  const rooms = [];
  for (const [n, cx] of B) {
    const hr = hangarRooms(cx, 0, 110);
    rooms.push(hr.interior, hr.gate);
  }
  // The rooms of the walk (models/belt.json): the body meets their walls, the hull is drawn clear of the works behind them.
  const box6 = (b) => ({min: b.slice(0, 3), max: b.slice(3)});
  const walkRooms = BELT.rooms.map((r) => ({...r, ...box6(r.box)}));
  const pit = box6(BELT.pit), intake = box6(BELT.intake), mouth = box6(BELT.mouth), pane = box6(BELT.window);
  for (const r of walkRooms) {
    if (!r.door) P.room(`belt_${r.id}`, r.kind ?? 'passage', r.min, r.max, r.name ? {name: r.name} : {});
    P.floor(`belt_${r.id}_floor`, r.min[0], r.min[2], r.max[0], r.max[2], 0);
  }
  P.room('belt_intake', 'intake', intake.min, intake.max, {name: 'Приёмка льда'});
  const clear = [...rooms, intake, mouth, pane, {min: [-397, 0, 110], max: [-395, 2.6, 111.6]}, ...[...walkRooms, pit].map((r) => ({min: r.min.map((v) => v - 1.2), max: [r.max[0] + 1.2, r.max[1] + 1.2, Math.min(r.max[2] + 1.2, 110.1)]}))];
  for (const b of carveBlock(hull, clear)) P.solid('hull', b.min, b.max, {hidden: true});
  for (const b of carveBlock({min: [-412, -28, 20], max: [-368, 14, 110]}, [...walkRooms, pane])) P.solid('mass', b.min, b.max, {hidden: true});
  P.solid('glass', [-411.12, pane.min[1], pane.min[2]], [-411.08, pane.max[1], pane.max[2]]);
  for (const t of BELT.things) P.solid('thing', t.box.slice(0, 3), t.box.slice(3), {hidden: true});
  for (const [n, cx] of B) {
    P.pad(`belt_pad_${n}`, [cx, 0, 131], PAD, `Ангар ${n}`, {number: String(n), hangar: `belt_hangar_${n}`});
    hangarRecord(P, `belt_hangar_${n}`, n, cx, 0, 110, {name: `Ангар ${n}`, label: String(n), embedded: true});
    hangarBay(P, `belt_hangar_${n}`, cx, 0, 110, {open: n === 1 ? ['back'] : [], name: `Ангар ${n}`, cargo: n === 1 ? 'belt_cargo' : `belt_cargo_h${n}`, repair: n === 1 ? 'belt_repair' : null});
  }
  P.terminal('belt_contracts', 'contracts', [-391.6, 1.3, 49.25], [0, 0, 1], 'Доска контрактов');
  P.terminal('belt_shop', 'shop', [-388.15, 1.2, 54.4], [-1, 0, 0], 'Магазин');
  P.terminal('belt_refinery', 'refinery', [-380.4, 1.3, 59.65], [0, 0, 1], 'Переработка');
  P.terminal('belt_bench', 'bench', [-379.4, 1.1, 86.75], [0, 0, -1], 'Верстак');
  P.terminal('belt_rent', 'rent', [-399.65, 1.3, 45.6], [-1, 0, 0], 'Аренда');
  const walk = BELT.walk;
  const spawn = [walk[0][0], 1.8, walk[0][1]];
  // What stands on the hull and behind it: plain volumes for the ships, drawn by models/make_works.py.
  // Before the mouth: two rails and the block of ice they bring in.
  P.solid('block', [-573, -11.5, 23.5], [-539, 22.5, 57.5], {shape: 'sphere', hidden: true});
  for (const z of [19, 62]) P.solid('rail', [-592, -15, z - 3], [-483, -9, z + 3], {hidden: true});
  const towers = [];
  for (const [tx, tz, r, h] of [[20, -30, 26, 190], [90, 40, 22, 150], [160, -45, 30, 230], [230, 35, 24, 170], [300, -30, 20, 140], [360, 45, 16, 110]]) {
    P.solid('tower', [tx - r, 30, tz - r], [tx + r, 30 + h, tz + r], {shape: 'cyl_y', style: 'refinery', hidden: true});
    towers.push([tx, tz, r, h]);
  }
  // Flare stacks.
  for (const [tx, tz] of [[420, -100], [440, 100]]) P.solid('tower', [tx - 4, 30, tz - 4], [tx + 4, 290, tz + 4], {shape: 'cyl_y', hidden: true});
  // Pipe racks between the towers.
  P.solid('pipes', [-60, 30, -82], [400, 48, -72], {hidden: true});
  P.solid('pipes', [-60, 30, 72], [400, 48, 82], {hidden: true});
  for (let i = 0; i < 8; i++) {
    const cx = -300 + i * 92, r = 38;
    P.solid('tank', [cx - r, -30 - r, -150 - 2 * r - 10], [cx + r, -30 + r, -160], {shape: 'sphere', hidden: true});
  }
  P.solid('tank', [-260, 30, -60], [-60, 80, -10], {shape: 'cyl_x', hidden: true});
  P.solid('tank', [-260, 30, 10], [-60, 80, 60], {shape: 'cyl_x', hidden: true});
  // Radiators at the east end, a conveyor from the intake up to the towers, a comms mast.
  for (let i = 0; i < 5; i++) P.solid('radiator', [400 + i * 16, 30, -150], [402 + i * 16, 170, 150], {hidden: true});
  P.solid('conveyor', [-440, 30, -8], [0, 48, 8], {hidden: true});
  P.solid('conveyor', [-470, 30, -12], [-430, 70, 12], {hidden: true});
  P.solid('mast', [466, 30, -4], [474, 300, 4], {hidden: true});
  P.decor.push(
    {kind: 'masses', file: 'works', list: {works_hull: [[0, 0, 0, 0, 1, 1, 1]], works_top: [[0, 0, 0, 0, 1, 1, 1]]}},
    {kind: 'sign', pos: [-310, 20, 150.05], facing: [0, 0, 1], text: 'ПОЯСНАЯ · ЛЁД И ВОДА', w: 120, h: 9, big: true},
    {kind: 'waysign', pos: [-401.7, 2.7, 46.4], facing: [0, 0, -1], hang: true, lines: [['↑', 'Зал дробилки'], ['↑', 'Ангар 1 · 80 м']]},
    {kind: 'waysign', pos: [-396, 2.85, 75.4], facing: [0, 0, 1], hang: true, lines: [['↑', 'Контракты · Магазин'], ['←', 'Переработка · Верстак']]},
    {kind: 'kit', name: 'belt', y: 0},
    {kind: 'people', y: 0, kit: 'belt', stand: [
      [-407.6, 60.4, 1.57, 'work', 'mechanic'], [-407.6, 62, 1.4, 'tablet', 'clerk'], [-407, 66, 1.57, 'lean', 'stoker'], [-409.45, 70.2, -1.57, 'sit', 'traveller'],
      [-396.4, 53.9, 3.14, 'lean', 'docker'], [-395.2, 53.9, 3.0, 'lean', 'woman'], [-386.3, 55.6, 1.57, 'work', 'coat'], [-389, 53, -1.57, 'work', 'traveller'],
      ...pair([-407, 52.4], [-406, 53], 'talk', 'folded', 'stoker', 'docker'),
      [-384, 70.8, 3.14, 'work', 'mechanic'], [-381.6, 64.4, 3.14, 'tablet', 'stoker'], [-374, 81, -1.57, 'work', 'mechanic'], [-381, 77.6, 3.14, 'work', 'docker'],
      [-399.75, 38.6, 1.57, 'sit', 'coat'], ...pair([-401, 40.4], [-401.9, 39.6], 'talk', 'tablet', 'woman', 'mechanic'), [-394.15, 96.6, 1.57, 'sit', 'docker'],
    ], walk: [
      {a: [-395.2, 74], b: [-395.2, 107], n: 2, v: 1.25}, {a: [-407.2, 56], b: [-407.2, 69], n: 1, v: 1.1}, {a: [-389.9, 53], b: [-389.9, 70], n: 1, v: 1.2},
    ]},
  );
  console.error(`belt: ${P.solids.length} solids`);
  return {P, spawn, walk, towers};
}

// ---------- the moon settlement ----------

const MINE = JSON.parse(readFileSync(resolve(here, '../models/mine.json'), 'utf8'));
const POST = JSON.parse(readFileSync(resolve(here, '../models/post.json'), 'utf8'));

/**
 * «Купол»: a town on the walls of a closed mine shaft (stage 7). The walk
 * goes along the shaft's rim: quarters, gallery, drill hall, lanes, lock,
 * field (models/mine.json, make_mine.py). Over the ground stands the machine
 * that serves the town (`outside` there, make_town.py) and an industrial
 * district of the city's masses at a quarter of their size.
 */
function buildSettlement(rng) {
  const P = new Place('settlement', 'Поселение «Купол»');
  const box6 = (b) => ({min: b.slice(0, 3), max: b.slice(3)});
  const hid = {hidden: true};
  const O = MINE.outside, zb = O.front[2];
  const S = [[1, -62], [2, 62]];
  const hangars = S.flatMap(([, cx]) => { const hr = hangarRooms(cx, 0, zb); return [hr.interior, hr.gate]; });
  // The rooms of the walk: the body meets their walls, the masses are drawn clear of the works behind them.
  const walkRooms = MINE.rooms.map((r) => ({...r, ...box6(r.box)}));
  for (const r of walkRooms) {
    if (!r.door) P.room(`settlement_${r.id}`, r.kind ?? 'passage', r.min, r.max, r.name ? {name: r.name} : {});
    P.floor(`settlement_${r.id}_floor`, r.min[0], r.min[2], r.max[0], r.max[2], 0);
  }
  const doors = [[-79, -77], [45, 47]].map(([a, b]) => ({min: [a, 0, zb], max: [b, 2.6, zb + 1.6]}));
  const inside = [...walkRooms, box6(MINE.pit)];
  // The shaft is a drum of open air; nobody gets into it: `nets` stand over the rails.
  const sh = MINE.shaft, ap = sh.r - 1;
  const hollow = {min: [sh.cx - ap, sh.bottom, sh.cz - ap], max: [sh.cx + ap, O.drum.y0 - 1, 350.5]};
  for (const b of carveBlock({min: [O.podium[0], -26, O.podium[2]], max: [O.podium[3], O.podium[4], zb]}, [...inside, hollow])) P.solid('mass', b.min, b.max, hid);
  for (const b of carveBlock(box6(O.front), [...inside, ...hangars, ...doors])) P.solid('mass', b.min, b.max, hid);
  for (const b of MINE.nets) P.solid('net', b.slice(0, 3), b.slice(3), hid);
  for (const t of MINE.things) P.solid('thing', t.box.slice(0, 3), t.box.slice(3), hid);
  for (const [n, cx] of S) {
    P.room(`settlement_hangar_${n}_rec`, 'hangar_rec', [cx - 28, 0, zb], [cx + 28, 16, zb + 40]);
    hangarRecord(P, `settlement_hangar_${n}`, n, cx, 0, zb, {name: `Ангар А${n}`, label: `А${n}`, embedded: true});
    hangarBay(P, `settlement_hangar_${n}`, cx, 0, zb, {open: ['back'], name: `А${n}`, cargo: `settlement_cargo_h${n}`, repair: n === 1 ? 'settlement_repair' : null});
    P.solid('vault', [cx - 29, O.front[4], zb + 2], [cx + 29, O.front[4] + 7, zb + 39], hid);
  }
  P.terminal('settlement_contracts', 'contracts', [8, 1.3, 360.25], [0, 0, 1], 'Доска контрактов');
  P.terminal('settlement_shop', 'shop', [13.85, 1.2, 368], [-1, 0, 0], 'Магазин');
  P.terminal('settlement_rent', 'rent', [-8.75, 1.3, 364], [1, 0, 0], 'Аренда');
  P.terminal('settlement_refinery', 'refinery', [-16, 1.3, 404.3], [0, 0, 1], 'Переработка');
  P.terminal('settlement_bench', 'bench', [16, 1.1, 404.3], [0, 0, 1], 'Верстак');
  // The landing field.
  P.pad('settlement_pad_1', [0, 0, 470], PAD, 'Площадка 1', {number: '1', open: true});
  for (const [n, cx] of S) P.pad(`settlement_hangar_${n}_pad`, [cx, 0, zb + 21], PAD, `Ангар А${n}`, {number: `А${n}`, hangar: `settlement_hangar_${n}`});
  P.terminal('settlement_cargo', 'cargo', [18, 0, 478], [-1, 0, 0], 'Грузовой лифт · Площадка 1', {platform: [8, 6]});
  P.floor('settlement_field', ...O.field, 0);
  // What stands over the ground: plain volumes for the ships, drawn by models/make_town.py.
  const D = O.drum;
  for (const [r, y0, y1] of [[D.a + 6, D.y0, D.y1], [96, D.y1, D.y1 + 7], [68, D.y1 + 7, D.y1 + 16], [28, D.y1 + 16, D.y1 + 36]]) P.solid('drum', [D.cx - r, y0, D.cz - r], [D.cx + r, y1, D.cz + r], {shape: 'cyl_y', ...hid});
  const plain = (kind, b, extra = {}) => P.solid(kind, b.slice(0, 3), b.slice(3), {...hid, ...extra});
  plain('canopy', O.canopy);
  plain('derrick', O.derrick, {style: 'mast'});
  for (const b of [...O.relief, ...O.racks, O.smelter, O.gallery, O.power, ...O.radiators, ...O.walls, O.deflector, ...O.freight]) plain('works', b);
  for (const [x, z, r, h] of [...O.stacks, ...O.silos, ...O.tanks]) P.solid('tank', [x - r, 0, z - r], [x + r, h, z + r], {shape: 'cyl_y', style: 'refinery', ...hid});
  for (const [x, y, z, r] of O.spheres) P.solid('tank', [x - r, y - r, z - r], [x + r, y + r, z + r], {shape: 'sphere', ...hid});
  for (const [x, z, r, h] of O.heaps) P.solid('heap', [x - r * 0.62, 0, z - r * 0.62], [x + r * 0.62, h * 0.6, z + r * 0.62], hid);
  P.solid('mast', [O.mast[0] - 3, 0, O.mast[1] - 3], [O.mast[0] + 3, O.mast[2], O.mast[1] + 3], {style: 'mast', ...hid});
  // The district round it: the city's masses at a quarter of their size, mains to them, plant between.
  const models = {}, cover = [[-140, 120, 116, 445], [-322, 180, -130, 400], [110, 80, 302, 400], [-412, 430, -280, 560], [-126, 440, 126, 1300], [-216, 512, -204, 528]];
  const sink = (x, z) => (x * x + z * z) / (2 * R_M);
  const put = (name, x, z, q, sx, sy, sz) => (models[name] ??= []).push([r2(x), r2(-sink(x, z)), r2(z), r3(q * Math.PI / 2), sx, sy, sz]);
  const mass = (name, x, z, q, s, sy = s) => {
    const c = [1, 0, -1, 0][q], n = [0, 1, 0, -1][q];
    const foot = [9e9, 9e9, -9e9, -9e9];
    for (const [x0, y0, z0, x1, y1, z1] of MASSES[name]) {
      const X = [c * x0 + n * z0, c * x1 + n * z1].map((v) => x + v * s), Z = [-n * x0 + c * z0, -n * x1 + c * z1].map((v) => z + v * s);
      P.solid('mass', [Math.min(...X), y0 * sy, Math.min(...Z)], [Math.max(...X), y1 * sy, Math.max(...Z)], hid);
      foot[0] = Math.min(foot[0], ...X); foot[1] = Math.min(foot[1], ...Z); foot[2] = Math.max(foot[2], ...X); foot[3] = Math.max(foot[3], ...Z);
    }
    put(name, x, z, q, s, sy, s);
    if (name !== 'duct') cover.push(foot);
  };
  for (const m of O.district) mass(...m);
  for (let gz = -1100; gz <= 1100; gz += 200) for (let gx = -1200; gx <= 1200; gx += 200) {
    const far = Math.hypot(gx, gz - 150);
    if (far > 1050 || rng() < 0.5 * (far / 1050) ** 3) continue;
    // A tile that meets something gives way to quarters of itself.
    const fits = (x, z, w) => !cover.some((c) => x - w < c[2] && x + w > c[0] && z - w < c[3] && z + w > c[1]);
    const parts = fits(gx, gz, 99) ? [[gx, gz, 0.5]] : [[-50, -50], [50, -50], [-50, 50], [50, 50]].map(([a, b]) => [gx + a, gz + b, 0.25]).filter(([x, z]) => fits(x, z, 49));
    for (const [x, z, s] of parts) {
      const h = s * (0.7 + rng() * 0.7);
      put(['works_a', 'works_b', 'works_c'][Math.floor(rng() * 3)], x, z, Math.floor(rng() * 4), s, r2(h), s);
      P.solid('mass', [x - 196 * s, -10, z - 196 * s], [x + 196 * s, 42 * h, z + 196 * s], hid);
    }
  }
  P.decor.push(
    {kind: 'masses', file: 'town', list: Object.fromEntries(['town_port', 'town_cap', 'town_yard'].map((n) => [n, [[0, 0, 0, 0, 1, 1, 1]]]))},
    {kind: 'masses', file: 'city', list: models},
    {kind: 'field_lights', rect: O.field},
    {kind: 'road', line: [[0, O.field[3]], [0, 1300], [-500, 2100]], w: 12},
    {kind: 'sign', pos: [0, 16.6, 445.3], facing: [0, 0, 1], text: 'КУПОЛ · РУДА · ВОДА', w: 40, h: 4, big: true},
    {kind: 'waysign', pos: [-21.2, 2.95, 352.6], facing: [-1, 0, 0], hang: true, lines: [['↑', 'Буровой зал'], ['↑', 'Площадка 1 · 130 м']]},
    {kind: 'waysign', pos: [4.6, 2.9, 380.6], facing: [0, 0, -1], hang: true, lines: [['↑', 'Площадка 1 · 90 м'], ['↑', 'Ангары А1 А2']]},
    {kind: 'kit', name: 'mine', y: 0, cut: MINE.cut},
    {kind: 'people', y: 0, kit: 'mine', stand: [
      // The gallery over the shaft and the quarters.
      [-15.5, 351.3, 3.14, 'lean', 'woman'], [-24.8, 352.8, 3.14, 'work', 'clerk'], [-14.6, 355.95, 3.14, 'sit', 'stoker'], ...pair([-33.6, 352.4], [-32.6, 352.9], 'talk', 'folded', 'mechanic', 'docker'),
      [-28.9, 363.8, 0.2, 'tablet', 'traveller'], [-25.6, 369.4, 3.0, 'folded', 'woman'],
      // The drill hall.
      [-6.6, 371.8, -1.57, 'work', 'mechanic'], [-8.55, 378, 1.57, 'sit', 'docker'], [-8.55, 379.6, 1.4, 'sit', 'coat'], [15.6, 367, -1.57, 'work', 'clerk'], [12.4, 370.4, 1.57, 'work', 'traveller'],
      ...pair([4.6, 379], [5.6, 379.8], 'talk', 'tablet', 'stoker', 'woman'), [9.6, 374.6, -1.57, 'lean', 'stoker'],
      // The lanes, the lock, the two shops.
      [-24, 390.9, 3.14, 'work', 'docker'], ...pair([-12.4, 387.4], [-11.4, 387], 'talk', 'folded', 'docker', 'mechanic'), [-31, 389.35, 0, 'sit', 'traveller'], [24.8, 391.8, 3.14, 'work', 'mechanic'], [-2.15, 421.8, 1.57, 'sit', 'docker'],
      [-13, 408.5, 0, 'work', 'stoker'], [-23.8, 411, -1.57, 'work', 'mechanic'], [12.2, 414.8, 1.57, 'work', 'mechanic'], [22.6, 406.2, 3.14, 'work', 'docker'],
    ], walk: [
      {a: [-34, 354.8], b: [3, 354.8], n: 2, v: 1.2}, {a: [10.4, 363.4], b: [10.4, 377.6], n: 1, v: 1.15}, {a: [-44, 391.6], b: [-19, 391.6], n: 1, v: 1.25}, {a: [0.9, 394], b: [0.9, 421], n: 1, v: 1.3},
    ]},
  );
  const walk = MINE.walk;
  const spawn = [walk[0][0], 1.8, walk[0][1]];
  console.error(`settlement: ${P.solids.length} solids, ${Object.values(models).reduce((a, l) => a + l.length, 0)} masses`);
  return {P, spawn, walk};
}

// ---------- the outpost on the moon (showcase stage 5) ----------

/**
 * «Рудный-7», a mining outpost 6.5 km south-west of the settlement, captured
 * by pirates (ТЗ 11; SC 5.0's PvE bunker missions). The yard one fights in is
 * a slot between working machines: the crusher under its bins in the west,
 * freight in the east, the modules in the north, a wall with a gate toward the
 * pad; a conveyor and a pipe bridge go over the heads. All of it comes from
 * models/post.json: the crates (1.25 m, the ТЗ's containers) and the two
 * concrete screens 3 × 1 × 2 m stand where the fight needs them. Four gunmen
 * at posts behind cover (`npcs`, read by the core). Everything in the
 * outpost's own frame, y up, ground at 0, the ship lands nose to −z.
 */
function buildOutpost() {
  const P = new Place('outpost', 'Аванпост «Рудный-7»');
  const O = POST.outside, hid = {hidden: true};
  const box6 = (b) => ({min: b.slice(0, 3), max: b.slice(3)});
  const plain = (kind, b, extra = {}) => P.solid(kind, b.slice(0, 3), b.slice(3), {...hid, ...extra});
  P.floor('outpost_apron', -36, -32, 36, 34, 0);
  P.floor('outpost_ground', -60, 34, 60, 110, 0);
  P.pad('outpost_pad_1', [0, 0, 66], PAD, 'Площадка аванпоста', {number: '1', open: true});
  // The command room behind its door, and what stands in it.
  const rooms = POST.rooms.map((r) => ({...r, ...box6(r.box)}));
  for (const b of carveBlock(box6(O.command), rooms)) P.solid('module', b.min, b.max, hid);
  for (const r of rooms) {
    if (!r.door) P.room(`outpost_${r.id}`, r.kind, r.min, r.max, {name: r.name});
    P.floor(`outpost_${r.id}_floor`, r.min[0], r.min[2], r.max[0], r.max[2], 0);
  }
  for (const t of POST.things) plain('thing', t.box, t.id ? {id: t.id} : {});
  for (const [id, ...b] of POST.covers) plain(id.includes('screen') ? 'screen' : 'crate', b, {id});
  // The machine round the yard, drawn by models/make_rudny.py.
  for (const b of [O.tower, O.store, O.power, ...O.links, O.porch, O.bins, O.west, O.stacks, O.pump, O.cells, O.conveyor, ...O.conveyor_legs, O.bridge, ...O.bridge_legs,
    ...O.blast, ...O.gate_posts, O.gate_beam, ...O.racks, O.deflector, O.headframe, O.hoist, O.ore_west, O.ore_south, ...O.ore_legs, ...O.radiators, ...O.freight]) plain('works', b);
  for (const [x, z, r, h] of O.tanks) plain('tank', [x - r, 0, z - r, x + r, h, z + r], {shape: 'cyl_y'});
  for (const [x, y, z, r] of O.spheres) plain('tank', [x - r, y - r, z - r, x + r, y + r, z + r], {shape: 'sphere'});
  for (const [x, z, r, h] of O.heaps) plain('heap', [x - r * 0.62, 0, z - r * 0.62, x + r * 0.62, h * 0.6, z + r * 0.62]);
  // The field of solar panels, the same rows as in make_rudny.py: a panel slopes up from 0.9 to 3.1 m over 3.6 m,
  // so its low half stops a body and one may stand under the high edge.
  const [sx0, sz0, sx1, sz1] = O.solar;
  for (let x = sx0; x + 7 <= sx1; x += 7) for (let z = sz0; z + 8 <= sz1; z += 8) {
    plain('works', [x, 0, z, x + 6.2, 2.2, z + 2.1]);
    plain('works', [x, 2.15, z + 2.1, x + 6.2, 3.24, z + 3.6]);
  }
  // The comm mast (drawn by the page: its light shows who holds the outpost).
  const [mx, , mz] = POST.mast;
  P.solid('mast', [mx - 0.4, 0, mz - 0.4], [mx + 0.4, POST.mast_h, mz + 0.4], {hidden: true, id: 'outpost_mast'});
  P.decor.push(
    {kind: 'outpost', mast: POST.mast, mast_h: POST.mast_h, beacons: [[-8, 5.2, -9], [20, 7, -9.2], [-20, 8, -11]], door: [0, 0, O.command[5]]},
    {kind: 'masses', file: 'rudny', list: Object.fromEntries(['rudny_yard', 'rudny_far'].map((n) => [n, [[0, 0, 0, 0, 1, 1, 1]]]))},
    {kind: 'kit', name: 'post', y: 0},
    {kind: 'sign', pos: [1.1, 6.35, 36.26], facing: [0, 0, 1], text: 'РУДНЫЙ-7', w: 10, h: 1.5, big: true},
    {kind: 'sign', pos: [0, 4.3, O.command[5] + 0.06], facing: [0, 0, 1], text: 'КОМАНДНЫЙ МОДУЛЬ', w: 5.6, h: 0.6, big: true},
  );
  // The gunmen: a post behind cover, facing the approach (+z, the pad).
  const npcs = [
    {id: 'npc_1', name: 'Стрелок у ворот', pos: [-1, 0, 12.4], face: [0, 0, 1]},
    {id: 'npc_2', name: 'Стрелок во дворе', pos: [9, 0, 6.6], face: [0, 0, 1]},
    {id: 'npc_3', name: 'Стрелок у склада', pos: [16, 0, -5.6], face: [-0.3, 0, 1]},
    {id: 'npc_4', name: 'Стрелок в модуле', pos: [-1.4, 0, -17.8], face: [0, 0, 1]},
  ];
  const spawn = [0, 1.8, 50];
  const walk = POST.walk;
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
        if (so.far || so.max[1] <= y + 0.05 || so.min[1] >= y + 1.9) continue;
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
    const y0 = t.floor ?? y;
    const stand = [t.pos[0] + f[0] * 1.2, y0, t.pos[2] + f[2] * 1.2];
    const blocked = P.solids.find((so) => so.max[1] > y0 + 0.05 && so.min[1] < y0 + 1.8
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
autoNav(sett.P, [[-12, 117, 248.5, 2, 0], [-117, 11, 447, 0, 0.2], [117, 11, 447, 1, 0.2], [-117, 11, 565, 0, 0.6], [117, 11, 565, 1, 0.6]]);

const lens = {
  city: checkWalk(city.P, city.walk, CITY_Y, 'city'),
  home: checkWalk(city.P, city.home.walk_up.slice(0, -1), city.home.fy, 'city apartment') + checkWalk(city.P, city.home.walk_down.slice(1), CITY_Y, 'city lobby'),
  station: checkWalk(station.P, station.walk, 0, 'station'),
  station_ways: Object.entries(DOCK.paths).map(([k, w]) => checkWalk(station.P, w, 0, `station, to the ${k}`)),
  ring_ways: Object.entries(QUARTER.paths).map(([k, w]) => checkWalk(station.P, w.map(([x, z]) => [x + QUARTER.at[0], z + QUARTER.at[2]]), QUARTER.at[1], `ring, ${k}`)),
  belt_ways: Object.entries(BELT.paths).map(([k, w]) => checkWalk(belt.P, w, 0, `belt, to the ${k}`)),
  belt_station: checkWalk(belt.P, belt.walk, 0, 'belt'),
  settlement_ways: Object.entries(MINE.paths).map(([k, w]) => checkWalk(sett.P, w, 0, `settlement, to the ${k}`)),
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
      river: RIFTS.map((r) => ({name: r.name, points: r.points, width: r.width, bed: BED, bank: BANK, dry: true})),
      flatten: {radius: FLAT_R, blend: 4000, height: CITY_Y},
      built: {rx: 11800, rz: 11000, cx: 0, cz: 0, arid: 14500},
      // No floor for the body here: the hangars' floors that move, the lift to the storey of boxes (src/game/frames.mjs).
      holes: city.holes,
      // The people's lifts under the port, for the map of the wristband (src/wrist/map/walk.mjs): `pass` is their door.
      lifts: [
        {car: STOREY.people.car, pass: [STOREY.people.car[0], STOREY.people.car[1] - 0.4, STOREY.people.car[2], STOREY.people.car[1]], floors: [CITY_Y, r2(STOREY.y + STOREY.people.gallery_y)], names: ['Палуба · ангары', 'Холл · этаж боксов'], speed: STOREY.people.v},
        {car: DEEP.lift.car, pass: [DEEP.lift.car[0], DEEP.lift.car[1] - 0.4, DEEP.lift.car[2], DEEP.lift.car[1]], floors: [STOREY.y, DEEP.floor], names: ['Холл · хаб', 'Личный ангар'], speed: DEEP.lift.v},
      ],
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
      paths: DOCK.paths,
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
      paths: BELT.paths,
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
      paths: MINE.paths,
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
