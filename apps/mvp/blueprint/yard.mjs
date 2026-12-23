// The port outside the hangar's gate, laid out from the day's cargo
// (yard-model.mjs). layout() is the general plan: rectangles and ways, no
// drawing. build() raises it: slabs, paint, houses, and lists of the things
// that repeat (containers, cranes, trucks). Another flow or another world, and
// the port is another one.
//
// Frame: as the hangar's (hangar.mjs): the gate is at z = 37, the city beyond +z.
import {Solids} from './solids.mjs';
import {INK, words, arrow, tag, plate, zone as mark, keepClear} from './pen.mjs';
import {chain} from './yard-model.mjs';

const X0 = -100, X1 = 101, BAY = 12.6, ROW = 2.75, BOX = [12.19, 2.59, 2.44];
/** How the rows stand for each machine: [the row's middle in its module], the module's step, the machine's own lane. */
const RACKS = {
  core: {rows: [0, 1, 2, 3, 4, 5].map((i) => 2.6 + i * ROW), step: 28, span: 23.6, lane: [18.4, 23]},
  middle: {rows: [0, 1, 2, 3, 4, 5, 6, 7].map((i) => 2.6 + i * 4.05), step: 42, span: 0, lane: [33.6, 41]},
  frontier: {rows: [0, 1, 2, 3].map((i) => 2 + i * ROW), step: 29.4, span: 0, lane: [12.4, 28.4]},
};
const rng = (s) => () => { s = (s * 16807) % 2147483647; return s / 2147483647; };

/** The general plan. */
export function layout(input) {
  const c = chain(input), R = RACKS[c.world], r = rng(4211), bays = 8, per = R.rows.length * bays;
  const modules = Math.ceil(c.slots / per), z0 = 114, depth = modules * R.step, x0 = 0;
  const stacks = [], want = Math.round(c.teu / 2);
  let left = c.slots, boxes = 0;
  for (let m = 0; m < modules; m++) for (let b = 0; b < bays; b++) for (let i = 0; i < R.rows.length; i++) {
    if (left-- <= 0) continue;
    stacks.push({m, b, i, x: x0 + BAY * (b + 0.5), z: z0 + m * R.step + R.rows[i], n: 0});
  }
  // What came is put where it is lowest, with the disorder of a living yard: mean height is far under the limit (UNCTAD, §128).
  for (; boxes < want; boxes++) { const a = [0, 1, 2].map(() => stacks[Math.floor(r() * stacks.length)]).filter((s) => s.n < c.W.tiers).sort((p, q) => p.n - q.n)[r() < 0.75 ? 0 : 1] ?? stacks.find((s) => s.n < c.W.tiers); if (!a) break; a.n++; }
  const store = {x0: X0, x1: X0 + 50, z0: 162, z1: 162 + Math.max(c.docks * 4.2 + 10, c.store / 50)};
  const end = Math.ceil((Math.max(z0 + depth, store.z1) + 8) / 6) * 6, dockZ = (store.z0 + store.z1) / 2;
  return {
    c, R, modules, bays, stacks, boxes, store, end,
    road: [96, 108], street: [-14, -3], yard: {x0, x1: x0 + BAY * bays, z0, z1: z0 + depth},
    pads: Array.from({length: c.hangars}, (_, i) => [[0, 66, -66, 132, -132][i], 68]),
    berths: Array.from({length: c.berths}, (_, i) => ({x: -79 + (i % 2) * 42, z: 134 + Math.floor(i / 2) * 44})),
    docks: Array.from({length: c.docks}, (_, i) => dockZ + (i - (c.docks - 1) / 2) * 4.2),
    tower: [-22, 80], house: {x0: 16, x1: 16 + 48, z: end + 8, floors: Math.max(2, Math.ceil(c.people * 9 / (48 * 12) + 1))},
  };
}

/** A colour says what is inside: the same for the box, its place on the floor and the drawing. */
export const CARGO = {plain: [0.035, 0.125, 0.27], cold: [0.50, 0.51, 0.50], empty: [0.15, 0.16, 0.17], hazard: [0.55, 0.15, 0.02]};

// ---------- the things that repeat ----------

const proto = {
  container(S) {
    const w = S.world, [L, H, D] = BOX, a = L / 2, d = D / 2;
    w.box(-a + 0.06, a - 0.06, 0.12, H - 0.05, -d + 0.05, d - 0.05, 'corr', 0.02);
    for (const x of [-1, 1]) for (const z of [-1, 1]) w.box(x * a, x * (a - 0.16), 0, H, z * d, z * (d - 0.16), 'corr', 0.012);
    for (const z of [-1, 1]) { w.box(-a, a, 0, 0.16, z * d, z * (d - 0.1), 'corr', 0.012); w.box(-a, a, H - 0.12, H, z * d, z * (d - 0.1), 'corr', 0.012); }
    for (const x of [-1, 1]) { w.box(x * a, x * (a - 0.1), H - 0.14, H, -d, d, 'corr', 0.012); w.box(x * a, x * (a - 0.1), 0, 0.16, -d, d, 'corr', 0.012); }
    for (const z of [-0.8, -0.3, 0.3, 0.8]) w.tube([a + 0.01, 0.2, z], [a + 0.01, H - 0.2, z], 0.022, 'steel', 6, {caps: false});
    for (const s of [1, -1]) { const F = S.frame({o: [0, 0], u: [s, 0], n: [0, s]}); F.ink(-3.6, H * 0.7, d - 0.03, 3.4, 0.5, 'wall', words('ПОРТ · 40', 0.4, {weight: 700}), {ppm: 60}); F.ink(4.7, H * 0.78, d - 0.03, 1.9, 0.5, 'wall', words(['30 480 КГ', '67 М³'], 0.17), {ppm: 90}); }
  },
  /** The rail gantry of a core world: 6 rows and a lane between its legs, nobody aboard. */
  gantry(S) {
    const w = S.world, h = 18.1, s = 23.6;
    for (const x of [-6.6, 6.6]) for (const z of [0, s]) { w.box(x - 0.45, x + 0.45, 1.5, h, z - 0.4, z + 0.4, 'orange', 0.06); }
    for (const z of [0, s]) { w.box(-8.4, 8.4, 0.75, 1.6, z - 0.5, z + 0.5, 'dark', 0.08); w.box(-6.6, 6.6, h * 0.55, h * 0.55 + 0.5, z - 0.25, z + 0.25, 'orange', 0.04); for (const x of [-7.4, -5.6, 5.6, 7.4]) w.tube([x, 0.42, z - 0.25], [x, 0.42, z + 0.25], 0.42, 'rubber', 18); w.box(-8.5, -8.38, 0.9, 1.45, z - 0.4, z + 0.4, 'hazard', 0); w.box(8.38, 8.5, 0.9, 1.45, z - 0.4, z + 0.4, 'hazard', 0); }
    for (const x of [-2.2, 2.2]) { w.box(x - 0.45, x + 0.45, h, h + 1.7, -2.4, s + 2.4, 'orange', 0.06); w.box(x - 0.1, x + 0.1, h + 1.7, h + 1.8, -2.2, s + 2.2, 'steel', 0); }
    for (const z of [0, s]) w.box(-6.9, 6.9, h - 0.2, h + 1.0, z - 0.42, z + 0.42, 'orange', 0.06);
    // The trolley over the third row, its spreader and four falls.
    const z = 8.1, y = 9.6; w.box(-2.9, 2.9, h + 1.8, h + 3.0, z - 1.9, z + 1.9, 'dark', 0.1); w.box(-1.6, 1.6, h + 3.0, h + 3.7, z - 1.2, z + 1.2, 'unit', 0.08);
    for (const x of [-2.6, 2.6]) for (const d of [-0.9, 0.9]) w.tube([x, y + 0.7, z + d], [x * 0.8, h + 1.9, z + d], 0.03, 'dark', 6, {caps: false});
    w.box(-6.05, 6.05, y, y + 0.35, z - 0.25, z + 0.25, 'mark_y', 0.03); w.box(-2.8, 2.8, y + 0.3, y + 0.8, z - 1.1, z + 1.1, 'mark_y', 0.05); for (const x of [-6.0, 6.0]) w.box(x - 0.15, x + 0.15, y - 0.05, y + 0.32, z - 1.2, z + 1.2, 'mark_y', 0.03);
    for (const x of [-6.6, 6.6]) for (const e of [0, s]) w.box(x - 0.3, x + 0.3, h - 0.45, h - 0.3, e - 0.3, e + 0.3, 'day', 0);
    const F = S.frame({o: [0, -0.42], u: [-1, 0], n: [0, -1]}); F.ink(0, h + 0.4, 0, 6, 0.9, 'wall', words('КРАН-АВТОМАТ · 40 Т', 0.55, {color: '#15171a', weight: 700}), {ppm: 60});
  },
  /** The straddle carrier of a middle world: a driver high over two tiers. */
  straddle(S) {
    const w = S.world, h = 9.6;
    for (const z of [-2.0, 2.0]) { w.box(-4.6, 4.6, 0.75, 1.5, z - 0.32, z + 0.32, 'orange', 0.06); for (const x of [-3.9, -1.3, 1.3, 3.9]) w.tube([x, 0.55, z - 0.24], [x, 0.55, z + 0.24], 0.55, 'rubber', 20); for (const x of [-3.6, 3.6]) w.box(x - 0.28, x + 0.28, 1.5, h, z - 0.26, z + 0.26, 'orange', 0.05); w.box(-4.4, 4.4, h, h + 0.7, z - 0.3, z + 0.3, 'orange', 0.05); }
    for (const x of [-3.6, 3.6]) w.box(x - 0.3, x + 0.3, h, h + 0.6, -2, 2, 'orange', 0.05); w.box(1.2, 4.0, h + 0.7, h + 1.9, -1.4, 1.4, 'dark', 0.08);
    w.box(-5.9, -4.2, h - 1.3, h + 0.7, -1.9, -0.3, 'unit', 0.08); w.box(-5.95, -4.7, h - 0.7, h + 0.45, -1.8, -0.4, 'glassy', 0.05);
    w.box(-6.05, 6.05, 5.7, 5.98, -0.25, 0.25, 'mark_y', 0.03); w.box(-2.2, 2.2, 5.9, 6.3, -1.1, 1.1, 'mark_y', 0.04); for (const x of [-1.8, 1.8]) w.tube([x, 6.2, 0], [x, h + 0.2, 0], 0.05, 'steel', 8, {caps: false});
  },
  /** The forklift of the frontier: one load, one driver, wide aisles. */
  forklift(S) {
    const w = S.world;
    w.box(-1.6, 1.6, 0.7, 1.9, -3.4, 1.9, 'orange', 0.12); w.box(-1.5, 1.5, 1.9, 2.6, -3.4, -1.7, 'dark', 0.1);
    w.box(-0.85, 0.85, 1.9, 3.9, -1.5, 0.3, 'unit', 0.08); w.box(-0.8, 0.8, 2.5, 3.6, -1.42, 0.34, 'glassy', 0.05); w.box(-0.9, 0.9, 3.85, 4.0, -1.6, 0.45, 'orange', 0.03);
    for (const [z, r] of [[1.4, 0.85], [-2.5, 0.75]]) for (const x of [-1.55, 1.55]) { w.tube([x - 0.4, r, z], [x + 0.4, r, z], r, 'rubber', 24); w.tube([x - 0.42, r, z], [x + 0.42, r, z], r * 0.5, 'mark_y', 18); }
    for (const x of [-0.7, 0.7]) w.box(x - 0.16, x + 0.16, 0.4, 6.2, 2.1, 2.45, 'dark', 0.03); w.box(-0.86, 0.86, 6.0, 6.2, 2.1, 2.45, 'dark', 0.03);
    w.box(-5.95, 5.95, 3.55, 3.85, 2.6, 2.9, 'mark_y', 0.03); w.box(-1.4, 1.4, 1.4, 3.6, 2.45, 2.62, 'mark_y', 0.03); for (const x of [-1.2, 1.2]) w.box(x - 0.15, x + 0.15, 1.3, 1.42, 2.6, 4.6, 'steel', 0.01);
  },
  /** A city truck with a driver, 16.5 m; the carrier of a core world has no cab. */
  truck(S) {
    const w = S.world;
    w.box(-6.4, 6.2, 1.05, 1.32, -0.5, 0.5, 'dark', 0.03); w.box(-6.4, 6.2, 1.2, 1.32, -1.2, 1.2, 'dark', 0.02); for (const x of [-5.4, -4.1, -2.8, 4.6, 8.6]) for (const z of [-1.05, 1.05]) { w.tube([x, 0.52, z - 0.17], [x, 0.52, z + 0.17], 0.52, 'rubber', 20); w.tube([x, 0.52, z - 0.18], [x, 0.52, z + 0.18], 0.26, 'steel', 14); }
    w.box(6.7, 9.3, 0.75, 3.35, -1.22, 1.22, 'unit', 0.18); w.box(8.7, 9.36, 1.95, 3.0, -1.1, 1.1, 'glassy', 0.08); w.box(7.6, 8.9, 2.0, 2.95, -1.26, 1.26, 'glassy', 0.04); w.box(9.28, 9.38, 0.95, 1.12, -1.0, -0.6, 'day', 0); w.box(9.28, 9.38, 0.95, 1.12, 0.6, 1.0, 'day', 0); w.box(6.2, 6.8, 0.7, 1.2, -1.1, 1.1, 'dark', 0.05); w.box(-6.46, -6.38, 1.05, 1.2, -1.1, -0.7, 'red', 0); w.box(-6.46, -6.38, 1.05, 1.2, 0.7, 1.1, 'red', 0);
  },
  carrier(S) {
    const w = S.world;
    w.box(-7.2, 7.2, 0.85, 1.3, -1.35, 1.35, 'unit', 0.12); w.box(-7.25, 7.25, 0.98, 1.06, -1.37, 1.37, 'dark', 0.02); w.box(-6.2, 6.2, 1.3, 1.34, -1.2, 1.2, 'dark', 0); for (const x of [-5.6, -4.2, 4.2, 5.6]) for (const z of [-1.05, 1.05]) w.tube([x, 0.5, z - 0.25], [x, 0.5, z + 0.25], 0.5, 'rubber', 20);
    for (const x of [-7.26, 7.26]) { w.box(x - 0.02, x + 0.02, 1.1, 1.2, -1.0, 1.0, x > 0 ? 'day' : 'red', 0); w.box(x - 0.03, x + 0.03, 0.6, 0.8, -1.2, 1.2, 'hazard', 0); }
  },
  /** The lighter: a frame that lands astride its cargo and leaves it on the floor. */
  lighter(S) {
    const w = S.world, L = 15.5, D = 10.2, y = 7.4;
    for (const z of [-D, D]) { w.box(-L, L, y, y + 2.0, z - 0.9, z + 0.9, 'panelw', 0.35); w.box(-L + 1, L - 1, y + 0.55, y + 0.95, z - 0.94, z + 0.94, 'dark', 0.04); w.box(-L + 0.4, -L + 5.4, y + 1.2, y + 1.5, z - 0.93, z + 0.93, 'orange', 0.02); }
    for (const x of [-12.8, -6.4, 0, 6.4, 12.8]) w.box(x - 0.55, x + 0.55, y + 0.2, y + 1.7, -D, D, 'unit', 0.12);
    w.box(-12, 12, y + 1.6, y + 2.6, -2.2, 2.2, 'panelw', 0.4); for (let i = 0; i < 5; i++) w.box(-10.4 + i * 4.4, -7.4 + i * 4.4, y + 2.6, y + 3.0, -1.5, 1.5, 'dark', 0.1);
    // The cabin looks down on the load; four pods lift at the corners.
    w.box(L - 1.2, L + 4.6, y - 0.4, y + 2.5, -2.3, 2.3, 'panelw', 0.7); w.box(L + 2.0, L + 4.75, y - 0.1, y + 1.7, -1.9, 1.9, 'glassy', 0.5); w.box(L - 1.0, L + 1.6, y + 0.5, y + 0.9, -2.34, 2.34, 'orange', 0.02);
    for (const x of [-L + 0.4, L - 3.4]) for (const s of [-1, 1]) {
      const z = s * (D + 3.0); w.box(x - 0.9, x + 0.9, y + 0.5, y + 1.6, s * D, z, 'unit', 0.1); w.tube([x, y - 1.6, z], [x, y + 2.9, z], 2.1, 'panelw', 30, {r2: 1.8}); w.tube([x, y - 2.5, z], [x, y - 1.6, z], 1.55, 'dark', 28, {r2: 2.0}); w.tube([x, y - 2.52, z], [x, y - 2.4, z], 1.35, 'black', 28); w.tube([x, y + 2.9, z], [x, y + 3.1, z], 1.6, 'black', 28); w.tube([x, y + 0.9, z], [x, y + 1.35, z], 2.03, 'dark', 30, {caps: false});
    }
    for (const x of [-12.8, 0, 12.8]) for (const s of [-1, 1]) { w.box(x - 0.35, x + 0.35, 0.3, y + 0.1, s * D - 0.35, s * D + 0.35, 'dark', 0.06); w.box(x - 0.2, x + 0.2, 0.2, 4.6, s * D - 0.2, s * D + 0.2, 'steel', 0.03); w.box(x - 1.1, x + 1.1, 0, 0.3, s * D - 0.8, s * D + 0.8, 'dark', 0.08); }
    for (const s of [-1, 1]) { const F = S.frame({o: [0, s * (D + 0.9)], u: [s, 0], n: [0, s]}); F.ink(s * -4, y + 1.35, 0, 9, 1.0, 'wall', words('ЛИХТЕР 24 · ПОРТ 7', 0.62, {color: '#15171a', weight: 700}), {ppm: 50}); }
    w.box(L + 4.4, L + 4.62, y - 0.36, y - 0.2, -1.4, 1.4, 'day', 0);
  },
  mast(S) {
    const w = S.world; w.box(-1.0, 1.0, 0, 0.9, -1.0, 1.0, 'mark_y', 0.08); w.tube([0, 0.9, 0], [0, 28, 0], 0.34, 'panel', 16, {r2: 0.2}); w.box(-2.4, 2.4, 27.6, 28.0, -0.5, 0.5, 'dark', 0.05); w.box(-0.5, 0.5, 27.6, 28.0, -2.4, 2.4, 'dark', 0.05);
    for (const [x, z] of [[-2, 0], [2, 0], [0, -2], [0, 2]]) w.box(x - 0.45, x + 0.45, 27.5, 27.6, z - 0.45, z + 0.45, 'day', 0);
  },
};

/** Raise the plan. Returns {S: the still part, things: [{S, at}], draw is in S.draw}. */
export function build(P) {
  const S = new Solids('yard'), w = S.world, {c, R, store, yard, end, street} = P, r = rng(977), y = 0.004, things = [];
  const line = (x0, x1, z0, z1, m) => w.box(x0, x1, -0.4, y + 0.004, z0, z1, m, 0);
  const frame = (x0, x1, z0, z1, q, m) => { line(x0, x1, z0, z0 + q, m); line(x0, x1, z1 - q, z1, m); line(x0, x0 + q, z0 + q, z1 - q, m); line(x1 - q, x1, z0 + q, z1 - q, m); };
  const dash = (x0, x1, z0, z1, a, b, m) => { const X = Math.abs(x1 - x0) > Math.abs(z1 - z0), L = X ? x1 - x0 : z1 - z0; for (let s = 0; s < L; s += a + b) X ? line(x0 + s, Math.min(x1, x0 + s + a), z0, z1, m) : line(x0, x1, z0 + s, Math.min(z1, z0 + s + a), m); };
  const say = (x, z, W, H, s, size, turn = 2, o = {}) => w.ink(x, y + 0.002, z, W, H, 'floor', words(s, size, o), {ppm: o.ppm ?? Math.min(70, 1500 / W), turn});
  const point = (x, z, turn, s = 3) => w.ink(x, y + 0.002, z, s, s * 0.55, 'floor', arrow(INK.white, 0), {ppm: 60, turn});
  const both = [X0 - 30, X1 + 30];

  // The floor of the port: slabs, and darker roads that carry the wheels.
  w.box(both[0], both[1], -0.6, 0, 37.4, end, 'slab', 0); w.box(-1500, 1500, -1.4, -0.06, -900, end + 2200, 'land', 0); w.box(both[0] - 470, both[1] + 470, -0.7, -0.03, end - 1, end + 82, 'road', 0);
  const road = (x0, x1, z0, z1) => w.box(x0, x1, -0.5, 0.002, z0, z1, 'road', 0);
  road(both[0], both[1], P.road[0], P.road[1]); road(street[0], street[1], P.road[1], end); road(both[0], both[1], 39, 45);
  for (let i = 0; i < 3; i++) dash(both[0], both[1], 41.95, 42.05, 3, 3, 'mark_w');
  line(both[0], both[1], 45, 45.12, 'mark_w'); line(both[0], both[1], 38.9, 39, 'mark_w');
  dash(both[0], both[1], 101.93, 102.07, 3, 4.5, 'mark_w'); line(both[0], both[1], 96, 96.15, 'mark_w'); line(both[0], both[1], 107.85, 108, 'mark_w');
  line(street[0], street[0] + 0.15, 108, end, 'mark_w'); line(street[1] - 0.15, street[1], 108, end, 'mark_w'); dash((street[0] + street[1]) / 2 - 0.07, (street[0] + street[1]) / 2 + 0.07, 112, end - 14, 3, 4.5, 'mark_w');
  for (let z = 122; z < end - 10; z += 40) { point(street[0] + 2.7, z, 1); point(street[1] - 2.7, z, 3); }
  for (let x = -90; x < 100; x += 45) { point(x, 98.9, 0); point(x + 20, 105, 2); }

  // The places where the small ships land, one before each gate: the circle, the ring, the clearance, the way in.
  P.pads.forEach(([x, z], i) => {
    const n = 48, ring = (a, q, m, d = 1) => { for (let k = 0; k < n; k++) if (k % d === 0) { const t = (k + 0.5) / n * Math.PI * 2, L = Math.PI * 2 * a / n; w.tilt(x + Math.cos(t) * a, y, z + Math.sin(t) * a, q, 0.006, L * 1.02, m, {ry: -t, cut: 0}); } };
    ring(14.5, 0.3, 'mark_y', 2); ring(11, 0.4, 'mark_w'); w.ink(x, y + 0.002, z, 7, 5.4, 'floor', words(String(7 + (i ? (i % 2 ? i + 1 : -i) : 0)), 5, {weight: 700}), {ppm: 40, turn: 2});
    line(x - 0.15, x + 0.15, 45.2, z - 11.4, 'mark_y'); for (const s of [-1, 1]) line(x + s * 12 - 0.075, x + s * 12 + 0.075, 45.2, 52, 'mark_r');
    for (let k = 0; k < 12; k++) { const t = k / 12 * Math.PI * 2; w.tube([x + Math.cos(t) * 13, 0, z + Math.sin(t) * 13], [x + Math.cos(t) * 13, 0.07, z + Math.sin(t) * 13], 0.16, k % 3 ? 'cyan' : 'amber', 14); }
    S.draw.zones.push({kind: 'red', name: `СТОЛ ${7 + (i ? (i % 2 ? i + 1 : -i) : 0)}`, min: [x - 14.5, 0, z - 14.5], max: [x + 14.5, 0, z + 14.5]});
    S.draw.flows.push({kind: 'gear', name: 'корабли', n: Math.round(30 / c.hangars), metres: Math.round(z - 37), pts: [[x, 0.1, z], [x, 0.1, 37]]});
  });

  // A roof carries what the hall under it needs: light from above on the plan's step, air in, smoke out.
  const roof = (F, deep) => {
    F.box(0, 66, 16.2, 16.8, -deep, 0.5, 'dark', 0.06); F.box(0.6, 65.4, 16.8, 16.9, -deep + 0.6, -0.4, 'podium', 0);
    for (let t = 9; t < 60; t += 12) for (let d = 8; d < deep - 4; d += 12) { F.box(t, t + 7, 16.9, 17.7, -d - 2.6, -d, 'panelw', 0.05); F.box(t + 0.3, t + 6.7, 17.7, 17.76, -d - 2.3, -d - 0.3, 'glassy', 0); }
    for (const t of [4.5, 61.5]) for (let d = 5; d < deep; d += 9) { F.box(t - 1.6, t + 1.6, 16.9, 18.9, -d - 3, -d, 'unit', 0.1); F.box(t - 1.2, t + 1.2, 18.9, 19.0, -d - 2.6, -d - 0.4, 'grate', 0); }
    F.box(2, 64, 16.9, 17.3, -deep + 1.4, -deep + 2.0, 'steel', 0.05);
  };
  // The fronts of the hangars: the plan's 66 m again and again.
  for (let i = 1; i <= 2; i++) for (const s of [-1, 1]) {
    const x = s * 66 * i, F = S.frame({o: [x + 33, 37.3], u: [-1, 0], n: [0, 1]}), used = P.pads.some((p) => p[0] === x);
    if (Math.abs(x) - 33 > both[1]) continue;
    F.box(0, 21, 0, 16.4, -30, 0, 'panel', 0.05); F.box(45, 66, 0, 16.4, -30, 0, 'panel', 0.05); F.box(21, 45, 10.5, 16.4, -30, 0, 'panel', 0.05); F.box(21, 45, 0, 10.6, -30, -1.2, used ? 'black' : 'panelw', 0);
    if (!used) for (let k = 0; k < 9; k++) F.box(21, 45, 0.1 + k * 1.16, 1.18 + k * 1.16, -1.2, -0.8, 'panelw', 0.06);
    else F.box(24, 42, 0.4, 8, -29.9, -1.3, 'day2', 0);
    F.box(20.2, 21.2, 0, 11.4, -0.2, 0.4, 'dark', 0.05); F.box(44.8, 45.8, 0, 11.4, -0.2, 0.4, 'dark', 0.05); F.box(20.2, 45.8, 10.5, 11.4, -0.2, 0.4, 'dark', 0.05);
    for (const t of [3, 9, 15, 51, 57, 63]) { F.box(t - 2.6, t + 2.6, 1.0, 5.4, 0, 0.12, 'panelw', 0.04); F.box(t - 2.6, t + 2.6, 6.2, 9.4, 0, 0.1, 'clad', 0.03); }
    F.ink(33, 13.6, 0.01, 8, 3.4, 'wall', words(String(7 + s * i), 3.0, {weight: 700}), {ppm: 40}); roof(F, 30);
  }
  // The front of our own hangar, seen from the port.
  { const F = S.frame({o: [33, 37.35], u: [-1, 0], n: [0, 1]}); for (const [a, b] of [[0, 20], [46, 66]]) { F.box(a, b, 0, 16.4, -0.4, 0.1, 'panel', 0.05); for (let t = a + 3.4; t < b; t += 6.6) { F.box(t - 2.6, t + 2.6, 1.0, 5.4, 0, 0.22, 'panelw', 0.04); F.box(t - 2.6, t + 2.6, 6.2, 9.4, 0, 0.2, 'clad', 0.03); } } F.box(20, 46, 11.4, 16.4, -0.4, 0.1, 'panel', 0.05); F.ink(33, 13.8, 0.11, 8, 3.4, 'wall', words('7', 3.0, {weight: 700}), {ppm: 40}); roof(F, 46); }

  // The table of the lighters: it lands astride its cargo; the empty one shows the places of 24 boxes.
  const bx = [], cargo = Object.values(CARGO), paint = () => { const k = r(), c = k < 0.5 ? cargo[0] : k < 0.72 ? cargo[1] : k < 0.94 ? cargo[2] : cargo[3], v = 0.72 + 0.6 * r(); return c.map((q) => q * v); };
  P.berths.forEach(({x, z}, i) => {
    frame(x - 20, x + 20, z - 18, z + 18, 0.3, 'mark_y'); for (const q of [-12.8, 0, 12.8]) for (const s of [-1, 1]) frame(x + q - 1.5, x + q + 1.5, z + s * 10.2 - 1.2, z + s * 10.2 + 1.2, 0.12, 'mark_w');
    for (let a = 0; a < 2; a++) for (let b = 0; b < 6; b++) { const X = x - 6.3 + a * 12.6, Z = z + (b - 2.5) * ROW; frame(X - 6.2, X + 6.2, Z - 1.32, Z + 1.32, 0.08, 'mark_w'); if (i === 0) for (let t = 0; t < 2; t++) bx.push([X, t * 2.6, Z, 0, paint()]); else if (b < 3 && a === 0) bx.push([X, 0, Z, 0, paint()]); }
    w.ink(x, y + 0.002, z + 15.2, 14, 2.4, 'floor', mark(String(i + 1), 'ЛИХТЕР', INK.white), {ppm: 60, turn: 2});
    S.draw.zones.push({kind: 'station', name: `ЛИХТЕР ${i + 1}`, label: [x, 0.3, z - 21], min: [x - 20, 0, z - 18], max: [x + 20, 0, z + 18]});
  });
  things.push({S: new Solids('lighter'), make: proto.lighter, at: [[P.berths[0].x, 0, P.berths[0].z, 0]]});

  // The stacks: a frame and an address for each place, so a box has a line of the drawing to stand on.
  const LET = 'АБВГДЕЖЗИКЛМНПРСТУФ';
  for (const s of P.stacks) { frame(s.x - 6.2, s.x + 6.2, s.z - 1.32, s.z + 1.32, 0.08, 'mark_w'); for (let t = 0; t < s.n; t++) bx.push([s.x, t * 2.6, s.z, 0, paint()]); if (!s.n) w.ink(s.x, y + 0.003, s.z, 5, 1.4, 'floor', words(`${LET[s.m]}${s.b + 1}-${s.i + 1}`, 0.9), {ppm: 40, turn: 2}); }
  const last = P.stacks.at(-1), M = c.machines, moving = [];
  for (let m = 0; m < P.modules; m++) {
    const z = yard.z0 + m * R.step;
    w.ink(yard.x0 - 1.4, y + 0.002, z + R.rows[2], 5.4, 2.4, 'floor', words(`${LET[m]}`, 2.2, {weight: 700}), {ppm: 40, turn: 3});
    if (c.world === 'core') { for (const q of [0, R.span]) { w.box(yard.x0 - 3, yard.x1 + 3, 0, 0.09, z + q - 0.05, z + q + 0.05, 'steel', 0); for (const e of [-0.7, 0.7]) line(yard.x0 - 3, yard.x1 + 3, z + q + e - 0.05, z + q + e + 0.05, 'mark_y'); } road(yard.x0, yard.x1, z + R.lane[0], z + R.lane[1]); }
    else { dash(yard.x0, yard.x1, z + (R.lane[0] + R.lane[1]) / 2 - 0.06, z + (R.lane[0] + R.lane[1]) / 2 + 0.06, 3, 4.5, 'mark_w'); }
    for (const x of [25, 76]) point(x, z + (R.lane[0] + R.lane[1]) / 2 - (c.world === 'core' ? 0 : 3), 0);
    if (m < M) moving.push([yard.x0 + BAY * (1.5 + Math.floor(r() * 5)), z, m]);
  }
  if (c.world === 'core') things.push({S: new Solids('gantry'), make: proto.gantry, at: moving.map(([x, z]) => [x, 0, z, 0])});
  if (c.world === 'middle') things.push({S: new Solids('straddle'), make: proto.straddle, at: moving.map(([x, z]) => [x, 0, z + R.rows[4], 0])});
  if (c.world === 'frontier') { things.push({S: new Solids('forklift'), make: proto.forklift, at: moving.map(([x, z]) => [x, 0, z + 21, Math.PI])}); for (const [x, z] of moving) bx.push([x, 1.42, z + 17.1, 0, paint()]); }
  S.draw.zones.push({kind: 'station', label: [(yard.x0 + yard.x1) / 2, 14, yard.z1 + 5], name: `ПЛОЩАДКА · ${Math.round(c.area).toLocaleString('ru')} М² · ${c.teu} TEU`, min: [yard.x0, 0, yard.z0], max: [yard.x1, 0, yard.z1]});

  // The store of small cargo: its doors stand 4.2 m apart, as many as the flow asks for; before them 35 m of empty floor.
  {
    const {x0, x1, z0, z1} = store, F = S.frame({o: [x1, z1], u: [0, -1], n: [1, 0]}), L = z1 - z0;
    F.box(0, L, 0, 11.5, -50, -0.3, 'clad', 0.05); F.box(0, L, 0, 1.25, -0.4, 0, 'dark', 0.02); F.box(0, L, 10.9, 11.9, -50.2, 0.15, 'dark', 0.05); F.box(0, L, 5.2, 5.5, -0.3, 2.6, 'dark', 0.05); for (let t = 3; t < L; t += 12) { F.box(t, t + 9, 8.0, 9.6, -0.35, -0.22, 'window', 0); F.box(t + 1, t + 6, 5.1, 5.2, 0.8, 1.2, 'day', 0); }
    P.docks.forEach((z, i) => { const t = z1 - z; F.box(t - 1.75, t + 1.75, 1.25, 4.9, -0.3, 0.28, 'dark', 0.06); F.box(t - 1.3, t + 1.3, 1.25, 4.3, 0.26, 0.31, i % 4 === 3 ? 'black' : 'panelw', 0); for (const s of [-1, 1]) F.box(t + s * 1.55 - 0.13, t + s * 1.55 + 0.13, 0.35, 1.2, 0, 0.32, 'rubber', 0.03); F.ink(t, 6.4, -0.29, 1.8, 1.3, 'wall', words(String(i + 1), 1.15, {weight: 700, color: '#15171a'}), {ppm: 70}); F.box(t + 1.86, t + 2.02, 2.2, 2.7, 0, 0.2, i % 3 ? 'green' : 'red', 0.02); for (const s of [-1.9, 1.9]) { const a = z1 - (t + s); line(x1 + 0.4, x1 + 17, a - 0.06, a + 0.06, 'mark_y'); } });
    F.ink(L / 2, 9.9, -0.29, Math.min(L * 0.6, 34), 1.2, 'wall', words('СКЛАД МЕЛКОГО ГРУЗА · К КОРАБЛЯМ', 0.95, {weight: 700, color: '#15171a'}), {ppm: 40});
    S.draw.zones.push({kind: 'station', name: `СКЛАД · ${Math.round(c.store).toLocaleString('ru')} М² · ${c.docks} ВОРОТ`, label: [(x0 + x1) / 2 - 4, 12, z1 - 12], min: [x0, 0, z0], max: [x1, 11.9, z1]}, {kind: 'clear', name: 'ДВОР 35 М ПУСТОЙ', label: [x1 + 20, 0.3, P.docks.at(-1) + 6], min: [x1, 0, P.docks[0] - 3], max: [x1 + 35, 0, P.docks.at(-1) + 3]});
    if (P.docks.length > 1) S.draw.dims.push({a: [x1 + 1, 0.1, P.docks[0]], b: [x1 + 1, 0.1, P.docks[1]], text: '4 200', why: 'dock'}); S.draw.dims.push({a: [x1, 0.1, P.docks[0] - 4], b: [x1 + 35, 0.1, P.docks[0] - 4], text: '35 000', why: 'dockyard'});
  }

  // The wheels. In a core world they carry themselves; elsewhere there is a driver, a queue and a place to wait.
  const t = [], q = [], car = c.world === 'core' ? proto.carrier : proto.truck, put = (x, z, a, full = true) => { t.push([x, 0, z, a]); if (full) bx.push([x + (c.world === 'core' ? 0 : -0.1 * Math.cos(a)), 1.34, z + (c.world === 'core' ? 0 : 0.1 * Math.sin(a)), a, paint()]); };
  P.docks.forEach((z, i) => { if (i % 4 !== 3 && i % 5 !== 2) put(store.x1 + 7.4, z, 0, true); });
  put(street[1] - 2.7, 150, -Math.PI / 2); put(street[0] + 2.7, Math.min(end - 20, 186), Math.PI / 2); put(34, 105, Math.PI); put(-52, 98.9, 0);
  if (c.world === 'core') P.stacks.length && put(yard.x0 + 58, yard.z0 + 20.7, 0); else put(yard.x0 + 50, yard.z0 + (R.lane[0] + R.lane[1]) / 2, 0);
  // Outside the fence the city's own trucks wait: 30 % of the day's, two hours and a half each.
  const g = {x: (street[0] + street[1]) / 2, z: end};
  for (let i = 0; i < c.parking; i++) { const x = -26 - i * 4; line(x - 2.06, x - 1.94, end + 16, end + 34, 'mark_w'); if (i % 3 !== 1) q.push([x, 0, end + 24.6, Math.PI / 2, i % 2]); }
  line(-26 - c.parking * 4 + 1.94, -26 - c.parking * 4 + 2.06, end + 16, end + 34, 'mark_w');
  things.push({S: new Solids(c.world === 'core' ? 'carrier' : 'truck'), make: car, at: t}); if (q.length) things.push({S: new Solids('citytruck'), make: proto.truck, at: q.map((v) => v.slice(0, 4))}); for (const [x, , z, a, f] of q) if (f) bx.push([x, 1.34, z + 0.1, a, paint()]);
  things.unshift({S: new Solids('container'), make: proto.container, at: bx});

  // The gate: a lane for every 120 trucks a day, one more shut; the house of the shift stands on the city's side.
  { const n = c.lanes + 1, W = n * 5; for (let i = 0; i <= n; i++) { const x = g.x - W / 2 + i * 5; w.box(x - 0.6, x + 0.6, 0, 0.18, end - 7, end + 7, 'mark_y', 0.04); if (i < n) { w.box(x - 0.55, x + 0.55, 0.18, 2.9, end - 1.3, end + 1.3, 'panelw', 0.08); w.box(x - 0.58, x + 0.58, 1.2, 2.4, end - 1.0, end + 1.0, 'glassy', 0.04); w.box(x + 0.6, x + (i === n - 1 ? 4.4 : 1.0), 1.0, 1.12, end - 2.2, end - 2.05, 'hazard', 0.01); w.ink(x + 2.5, y + 0.002, end - 11, 2.4, 2.6, 'floor', words(String(i + 1), 2.2, {weight: 700}), {ppm: 50, turn: 2}); } } w.box(g.x - W / 2 - 1.5, g.x + W / 2 + 1.5, 5.4, 6.3, end - 5, end + 5, 'dark', 0.1); w.box(g.x - W / 2 - 1.2, g.x + W / 2 + 1.2, 5.3, 5.4, end - 4, end + 4, 'day2', 0); for (const s of [-1, 1]) w.box(g.x + s * (W / 2 + 0.3) - 0.25, g.x + s * (W / 2 + 0.3) + 0.25, 0, 5.4, end - 0.3, end + 0.3, 'dark', 0.04);
    const F = S.frame({o: [g.x, end + 5.01], u: [1, 0], n: [0, 1]}); F.ink(0, 5.85, 0, 9, 0.7, 'wall', words('ПОРТ 7 · ГРУЗ', 0.5, {weight: 700}), {ppm: 60, glow: 1});
    for (const [a, b] of [[both[0], g.x - W / 2 - 1.6], [g.x + W / 2 + 1.6, both[1]]]) for (let x = a; x < b; x += 6) { const e = Math.min(b, x + 6); w.box(x + 0.05, e - 0.05, 0.1, 2.6, end - 0.03, end + 0.03, 'grate', 0); w.box(x - 0.05, x + 0.05, 0, 2.8, end - 0.06, end + 0.06, 'dark', 0); }
    S.draw.zones.push({kind: 'station', name: `ВОРОТА · ${c.lanes} + 1`, min: [g.x - W / 2, 0, end - 7], max: [g.x + W / 2, 6, end + 7]}); }
  { const h = P.house, H = h.floors * 3.6; w.box(h.x0, h.x1, 0, H, h.z, h.z + 12, 'panelw', 0.06); for (let i = 0; i < h.floors; i++) for (const z of [h.z - 0.06, h.z + 12.06]) for (let k = 0; k < 8; k++) w.box(h.x0 + 0.8 + k * 6, h.x0 + 5.6 + k * 6, i * 3.6 + 1.0, i * 3.6 + 2.7, z - 0.05, z + 0.05, (k * 7 + i * 3) % 5 < 2 ? 'window' : 'glassy', 0.02); w.box(h.x0 - 0.2, h.x1 + 0.2, H, H + 0.7, h.z - 0.2, h.z + 12.2, 'dark', 0.05); S.draw.zones.push({kind: 'people', name: `СМЕНА · ${c.people} ЧЕЛОВЕК · ${c.seats} МЕСТ · ${c.showers} ДУШЕЙ`, min: [h.x0, 0, h.z], max: [h.x1, H, h.z + 12]}); S.draw.flows.push({kind: 'people', name: 'смена', n: c.people, tag: [20, 0.3, end - 10], metres: Math.round(h.z - 104), pts: [[h.x0, 0.1, h.z + 6], [street[1] + 1.5, 0.1, h.z + 6], [street[1] + 1.5, 0.1, 104]]}); }

  // The tower of the master of the port: every place of the plan is in its windows.
  {
    const [x, z] = P.tower, C = 2.1, R = 4.6, top = 30;
    // Four legs, a lift between them, stairs round the lift: what the height is made of is seen from the ground.
    for (const a of [-1, 1]) for (const b of [-1, 1]) { w.box(x + a * 2.9 - 0.35, x + a * 2.9 + 0.35, 0, top, z + b * 2.9 - 0.35, z + b * 2.9 + 0.35, 'panelw', 0.08); w.box(x + a * 2.9 - 0.7, x + a * 2.9 + 0.7, 0, 0.5, z + b * 2.9 - 0.7, z + b * 2.9 + 0.7, 'dark', 0.08); }
    w.box(x - C + 0.5, x + C - 0.5, 0, top, z - C + 0.5, z + C - 0.5, 'clad', 0.05); w.box(x - 0.9, x + 0.9, 0.4, top - 0.4, z - C + 0.38, z - C + 0.52, 'glassy', 0);
    for (let i = 0; i < 9; i++) {
      const h = 3 + i * 3.2; for (const s of [-1, 1]) { w.box(x - 3.2, x + 3.2, h, h + 0.3, z + s * 2.9 - 0.16, z + s * 2.9 + 0.16, 'unit', 0.03); w.box(x + s * 2.9 - 0.16, x + s * 2.9 + 0.16, h, h + 0.3, z - 3.2, z + 3.2, 'unit', 0.03); }
      w.box(x - 2.8, x + 2.8, h, h + 0.08, z + 1.7, z + 2.75, 'grate', 0); w.tilt(x, h + 1.6, z + (i % 2 ? 2.5 : 2.0), 5.4, 0.12, 0.6, 'dark', {rz: (i % 2 ? 1 : -1) * 0.53, cut: 0.02});
    }
    w.box(x - R, x + R, top - 0.9, top, z - R, z + R, 'dark', 0.12); w.box(x - R - 1.5, x + R + 1.5, top - 0.1, top, z - R - 1.5, z + R + 1.5, 'grate', 0); for (const s of [-1, 1]) for (const h of [0.5, 1.1]) { w.tube([x - R - 1.4, top + h, z + s * (R + 1.4)], [x + R + 1.4, top + h, z + s * (R + 1.4)], 0.03, 'mark_y', 8); w.tube([x + s * (R + 1.4), top + h, z - R - 1.4], [x + s * (R + 1.4), top + h, z + R + 1.4], 0.03, 'mark_y', 8); }
    // The windows lean outward, so the lamps of the room do not lie on the view of the floor.
    w.box(x - R + 0.5, x + R - 0.5, top, top + 0.9, z - R + 0.5, z + R - 0.5, 'panelw', 0.06); w.box(x - 3.4, x + 3.4, top + 2.7, top + 2.8, z - 3.4, z + 3.4, 'day2', 0);
    for (const s of [-1, 1]) { w.tilt(x, top + 1.9, z + s * (R - 0.25), 8.5, 2.1, 0.06, 'glassy', {rx: s * 0.26, cut: 0.01}); w.tilt(x + s * (R - 0.25), top + 1.9, z, 0.06, 2.1, 8.5, 'glassy', {rz: -s * 0.26, cut: 0.01}); for (let k = -2; k <= 2; k++) { w.tilt(x + k * 2.1, top + 1.9, z + s * (R - 0.2), 0.1, 2.15, 0.14, 'dark', {rx: s * 0.26, cut: 0.01}); w.tilt(x + s * (R - 0.2), top + 1.9, z + k * 2.1, 0.14, 2.15, 0.1, 'dark', {rz: -s * 0.26, cut: 0.01}); } }
    w.box(x - R - 0.35, x + R + 0.35, top + 2.9, top + 3.4, z - R - 0.35, z + R + 0.35, 'panelw', 0.1); w.box(x - 2.2, x + 2.2, top + 3.4, top + 4.4, z - 1.6, z + 2.2, 'unit', 0.1);
    w.tube([x, top + 4.4, z], [x, top + 7.6, z], 0.16, 'panel', 12); w.box(x - 2.6, x + 2.6, top + 7.4, top + 8.1, z - 0.22, z + 0.22, 'panelw', 0.1); w.tube([x + 1.8, top + 4.4, z + 1.8], [x + 1.8, top + 11.5, z + 1.8], 0.06, 'steel', 8); w.ball([x + 1.8, top + 11.5, z + 1.8], 0.16, 'red', 10);
    const F = S.frame({o: [x, z - 3.08], u: [-1, 0], n: [0, -1]}); F.box(-1.9, 1.9, 18.2, 23.0, 0, 0.14, 'dark', 0.03); F.ink(0, 20.6, 0.145, 3.4, 4.4, 'wall', words('7', 4.2, {weight: 700}), {ppm: 60}); frame(x - 4.4, x + 4.4, z - 4.4, z + 4.4, 0.15, 'mark_y');
  }
  const masts = []; for (let z = 112; z < end; z += 42) for (const x of [-1.2, X1 + 3]) masts.push([x, 0, z, 0]); for (const x of [33, 99, -99]) masts.push([x, 0, 92, 0]);
  things.push({S: new Solids('mast'), make: proto.mast, at: masts});

  // The ways of the cargo: from the lighter to the stack, to the store, to the city; one direction for all (СП 316, 7.1.11).
  const D = S.draw, b0 = P.berths[0], s1 = street[1] - 2.7, s0 = street[0] + 2.7, mid = (yard.z0 + Math.min(yard.z1, yard.z0 + R.step)) / 2 + 6;
  const tags = {'в город': [s1 + 14, 0.3, end - 30], 'контейнеры на площадку': [22, 0.3, 102], 'мелкий груз на склад': [store.x1 + 20, 0.3, b0.z + 20]};
  const L = (...p) => Math.round(p.slice(1).reduce((s, v, i) => s + Math.hypot(v[0] - p[i][0], v[2] - p[i][2]), 0)), way = (kind, name, n, ...p) => D.flows.push({kind, name, n, tag: tags[name], metres: L(...p), pts: p});
  way('unit', 'контейнеры на площадку', c.boxes - c.small, [b0.x + 21, 0.1, b0.z - 20], [s0, 0.1, b0.z - 20], [s0, 0.1, 105], [16, 0.1, 105], [16, 0.1, mid]);
  way('cargo', 'мелкий груз на склад', c.small, [b0.x + 12, 0.1, b0.z + 19], [store.x1 + 24, 0.1, b0.z + 19], [store.x1 + 24, 0.1, P.docks[Math.floor(P.docks.length / 2)]], [store.x1, 0.1, P.docks[Math.floor(P.docks.length / 2)]]);
  way('cargo', 'в город', c.boxes - c.small, [40, 0.1, mid], [s1 + 6, 0.1, mid], [s1, 0.1, mid], [s1, 0.1, end + 10]);
  way('gear', 'к ангарам', c.small, [store.x1 - 25, 0.1, store.z0], [store.x1 - 25, 0.1, 156], [X0 + 2, 0.1, 156], [X0 + 2, 0.1, 42], [-6, 0.1, 42]);
  for (const f of D.flows) f.wide = 0.35 + 0.012 * f.n;       // the wider the way, the more goes along it in a day
  return {S, things, cars: t.length + q.length, boxes: bx.length};
}
export {proto, X0, X1};
