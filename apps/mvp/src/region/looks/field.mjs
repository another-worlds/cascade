// What stands under the open sky of the camps: cliffs and stones, an inflated
// house, a heater with people round it, strings of lamps, pennants on rods
// (there is no wind here, a wire holds them), a tank, tools on a wall.
import {rng, vec} from './build.mjs';
import {WARM, COLD, HEAT, AMBER, cable, facing, clutter} from './common.mjs';

// ---------- stone ----------

const h3 = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
/** Smooth noise 0…1 at a point. */
export function noise3(x, y, z) {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), f = (t) => t * t * (3 - 2 * t), u = f(x - i), v = f(y - j), w = f(z - k);
  const L = (a, b, t) => a + (b - a) * t, q = (a, b, c) => h3(i + a, j + b, k + c);
  return L(L(L(q(0, 0, 0), q(1, 0, 0), u), L(q(0, 1, 0), q(1, 1, 0), u), v), L(L(q(0, 0, 1), q(1, 0, 1), u), L(q(0, 1, 1), q(1, 1, 1), u), v), w);
}

/** A stone: a ball pushed in by planes. */
export function rock(B, p, size, seed = 1, mat = 'moon', o = {}) {
  let s = Math.abs(Math.round(seed * 7919)) + 13; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const cuts = Array.from({length: 12}, () => { const v = vec.norm([r() * 2 - 1, r() * 2 - 1, r() * 2 - 1]); return [v, 0.55 + r() * 0.32]; }), n = o.n ?? (size > 1 ? 14 : 9), k = Math.round(n * 0.65);
  B.sheet(mat, n, k, (u, v) => { const a = u * Math.PI * 2, f = Math.PI * (v - 0.5); let q = [Math.sin(a) * Math.cos(f), Math.sin(f), Math.cos(a) * Math.cos(f)]; for (const [d, h] of cuts) { const e = vec.dot(q, d) - h; if (e > 0) q = q.map((c, i) => c - d[i] * e * 0.9); } return [p[0] + q[0] * size, p[1] + (q[1] * 0.7 + 0.3) * size, p[2] + q[2] * size]; }, {flat: true});
}

/**
 * A cliff in the place of a box: its faces broken into slabs, leaning back
 * with the height. `keep`: sides ('S' …) that stay flat up to 3 m, where the
 * hands work.
 */
export function cliff(B, box, {seed = 1, cell = 2.2, keep = '', mat = 'moon', lean = 0.22, rough = 1.3, skip = ''} = {}) {
  const {min: a, max: b} = box, c = [(a[0] + b[0]) / 2, 0, (a[2] + b[2]) / 2], H = b[1], hx = (b[0] - a[0]) / 2, hz = (b[2] - a[2]) / 2;
  const S = seed * 13.7;
  cell *= 0.62;
  /** Where a point of the box's skin goes; the same for both faces of an edge. */
  const bend = (x, y, z) => {
    const t = y / H, k = 1 - lean * t ** 1.4;
    let X = c[0] + (x - c[0]) * (1 - (1 - k) * Math.min(1, 8 / hx)), Z = c[2] + (z - c[2]) * (1 - (1 - k) * Math.min(1, 8 / hz)), Y = y;
    // Two sizes of steps: slabs of 5 m, broken stones of 1.6 m.
    const q = (s, o) => (Math.floor(noise3(x / s + S + o, y / (s * 0.7) + o, z / s - S) * 5) / 4 - 0.5);
    // And what is smaller: cracks that run through the slabs, crumbled faces.
    const low = Math.min(1, y / 3.2), A = rough * (0.35 + 0.65 * t), f = (o) => (noise3(x / 1.15 + S + o, y / 0.95 - o, z / 1.15 + o) - 0.5) * 0.55 + (Math.abs(noise3(x / 2.6 - S, y / 2.2 + o, z / 2.6 + S) - 0.5) - 0.2) * 0.9;
    let dx = (q(5, 1) * 1.5 + q(1.9, 7) * 0.7) * A + f(31), dz = (q(5, 13) * 1.5 + q(1.9, 19) * 0.7) * A + f(47), dy = (noise3(x / 4.2 + S, 3, z / 4.2) - 0.55) * rough * 2.4 * t;
    if (y < 0.05) { Y = -0.4; dx *= 0.4; dz *= 0.4; }
    const flat = (side) => keep.includes(side);
    if (flat('S') && z > b[2] - 0.05) dz = low < 1 ? Math.min(0, dz) * low * low - 0.0 : dz;
    else if (z > b[2] - 0.05) dz = Math.max(dz, -0.2 - t * 2) + 0.25;
    if (z < a[2] + 0.05) dz -= 0.25; if (x > b[0] - 0.05) dx += 0.2; if (x < a[0] + 0.05) dx -= 0.2;
    return [X + dx, Math.max(-0.4, Y + dy), Z + dz];
  };
  const wall = (p0, p1, k) => { if (skip.includes(k)) return; const L = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]), nu = Math.max(2, Math.round(L / cell)), nv = Math.max(3, Math.round(H / cell)); B.sheet(mat, nu, nv, (u, v) => bend(p0[0] + (p1[0] - p0[0]) * u, H * v, p0[1] + (p1[1] - p0[1]) * u)); };
  wall([a[0], b[2]], [b[0], b[2]], 'S'); wall([b[0], a[2]], [a[0], a[2]], 'N'); wall([b[0], b[2]], [b[0], a[2]], 'E'); wall([a[0], a[2]], [a[0], b[2]], 'W');
  B.sheet(mat, Math.max(2, Math.round(hx * 2 / cell)), Math.max(2, Math.round(hz * 2 / cell / 1.6)), (u, v) => bend(a[0] + (b[0] - a[0]) * u, H, b[2] + (a[2] - b[2]) * v));
}

/** Stones of many sizes thrown over a field. */
export function scatter(B, list, {seed = 1} = {}) { const R = rng(seed); for (const [x, z, r, n, s] of list) for (let i = 0; i < n; i++) { const a = R() * 7, d = Math.sqrt(R()) * r, q = s * (0.35 + R() * R() * 1.2); rock(B, [x + Math.cos(a) * d, -q * 0.12, z + Math.sin(a) * d], q, R() * 90, ['moon', {tint: 0.85 + R() * 0.35}]); } }

/** A heap of broken rock: a cone of soil with stones on it. */
export function heap(B, x, z, r, h, {seed = 1, mat = 'soil', stones = 10, stone = 'moon'} = {}) {
  const R = rng(seed);
  B.sheet(mat, 18, 6, (u, v) => { const a = u * Math.PI * 2, q = 1 - v, k = 1 + 0.16 * Math.sin(a * 3 + seed) + 0.1 * Math.sin(a * 7 + seed * 2); return [x + Math.sin(a) * r * q * k, h * (1 - q ** 1.25) - 0.03, z + Math.cos(a) * r * q * k]; });
  for (let i = 0; i < stones; i++) { const a = R() * 7, q = Math.sqrt(R()); rock(B, [x + Math.cos(a) * r * q, h * (1 - q ** 1.25) - 0.04, z + Math.sin(a) * r * q], 0.1 + R() * 0.22, i + seed, stone); }
}

/** A vein in a wall of rock: lumps of the ore round a spot. `n` looks out of the wall. */
export const ORE = {ore_li: ['pale', {color: [.52, .40, .56], rough: 0.35}], ore_cu: ['teal', {color: [.05, .34, .27], rough: 0.4}], ore_ti: ['steel', {color: [.16, .19, .26], rough: 0.35, metal: 0.7}], crystal: ['cyan', {color: [.40, .17, .86], glow: 0.7, rough: 0.15}]};
export function vein(B, s, {seed = 1} = {}) {
  const R = rng(seed * 31 + 5), m = ORE[s.good] ?? 'steel', [w, h] = s.size;
  // The face itself, its edge and its lumps to be won are drawn by labour/drill.mjs: a sheet
  // w × h in the wall's plane. Here is what goes on round it: the band of ore in the rock, what fell down.
  B.at(s.pos, 0, () => {
    // The band goes on into the rock on both sides.
    for (let i = 0; i < 10; i++) { const k = i % 2 ? 1 : -1, x = k * (w / 2 + 0.35 + R() * 0.9), y = 0.42 * Math.sign(x) * 0.6 + (R() - 0.5) * 0.7; rock(B, [x, y, 0.0], 0.07 + R() * 0.12, seed * 100 + i, m, {n: 6}); }
    for (let i = 0; i < 7; i++) rock(B, [(R() - 0.5) * w * 1.1, -s.pos[1] + 0.03, 0.25 + R() * 0.5], 0.06 + R() * 0.12, seed * 70 + i, i % 3 ? 'moon' : m, {n: 6});
    if (s.good === 'crystal') for (let i = 0; i < 12; i++) { const k = i % 2 ? 1 : -1, x = k * (w / 2 + 0.05 + R() * 0.3), y = (R() - 0.5) * h * 1.1, l = 0.16 + R() * 0.3, a = k * (0.3 + R() * 0.9), b = (R() - 0.5) * 1.1; B.tube(m, [x, y, 0], [x + Math.sin(a) * l, y + Math.sin(b) * l, Math.cos(a) * l * 0.9 + 0.05], 0.03 + R() * 0.03, {n: 6, r2: 0.004}); }
  });
  if (s.good === 'crystal') { B.halo([s.pos[0], s.pos[1], s.pos[2] + 0.3], [.46, .20, 1], 2.4, {k: 0.28}); B.shineAt([s.pos[0], s.pos[1], s.pos[2] + 0.45], [.46, .20, 1], 0.7, {r: 0.2}); }
}

// ---------- an inflated house ----------

/**
 * A long tent under pressure over a building's box: rounded ribs a metre
 * wide, belts between them, a skirt weighed down with bags. Its long side is
 * x or z; openings are left where the hard airlocks stand.
 */
export function inflated(B, D, {mat = 'quilt', belt = 'graphite', fat = 0.55, holes = [], stripe = null, seed = 1} = {}) {
  const {min: a, max: b} = D, W = b[0] - a[0], L = b[2] - a[2], H = b[1] + fat + 0.35, cx = (a[0] + b[0]) / 2, cz = (a[2] + b[2]) / 2, n = Math.round(W / 1.25), rx = W / 2 + fat, rz = L / 2 + fat, e = 3.4;
  const seg = 5, arc = 26;
  const skin = (x, t) => { // x along the house, t across: 0 the south foot … 1 the north foot
    const k = x / rx, end = Math.max(0, Math.abs(k) - 0.80) / 0.20, s = (1 - end ** 2.4 * 0.62), bulge = 0.10 * Math.abs(Math.sin((x + rx) / (2 * rx) * n * Math.PI)) - 0.05;
    const f = t * Math.PI, p = (v, q) => Math.sign(v) * Math.abs(v) ** q, c = p(Math.cos(f), 2 / e), y = p(Math.sin(f), 2 / e);
    return [cx + x, Math.max(-0.05, y * H * (0.72 + 0.28 * s) * (1 + bulge * 0.4) * (0.985 + 0.0 * seed)), cz + c * (rz * s + bulge)];
  };
  const hole = (p) => holes.some((h) => p[0] > h.min[0] && p[0] < h.max[0] && p[1] < h.max[1] && p[1] > h.min[1] && p[2] > h.min[2] && p[2] < h.max[2]);
  // Cells one by one, so that openings can be left out.
  const m1 = B.mat(mat), m2 = stripe ? B.mat(stripe) : m1, nu = n * seg, id = [];
  const P = Array.from({length: nu + 1}, (_, i) => Array.from({length: arc + 1}, (_q, j) => skin(-rx + 2 * rx * i / nu, j / arc)));
  const N = (i, j) => { const u = vec.sub(P[Math.min(nu, i + 1)][j], P[Math.max(0, i - 1)][j]), v = vec.sub(P[i][Math.min(arc, j + 1)], P[i][Math.max(0, j - 1)]); return vec.norm(vec.cross(u, v)); };
  for (let i = 0; i <= nu; i++) { id.push([]); for (let j = 0; j <= arc; j++) { const q = N(i, j); id[i].push(B.v(P[i][j], q, stripe && Math.floor(i / seg) % 4 === 1 ? m2 : m1)); } }
  for (let i = 0; i < nu; i++) for (let j = 0; j < arc; j++) { const c = [0, 1, 2].map((k) => (P[i][j][k] + P[i + 1][j + 1][k]) / 2); if (hole(c)) continue; B.t(id[i][j], id[i + 1][j], id[i + 1][j + 1]); B.t(id[i][j], id[i + 1][j + 1], id[i][j + 1]); }
  // The two ends: flat drums of cloth.
  for (const s of [0, nu]) { const k = s ? 1 : -1, c = [P[s][0][0] + k * 0.22, H * 0.42, cz], ring = P[s].slice(); B.sheet(mat, arc, 4, (u, v) => { const q = ring[Math.round((k > 0 ? 1 - u : u) * arc)]; const f = 1 - v; return [q[0] + k * 0.42 * Math.sin(v * Math.PI / 2), c[1] + (q[1] - c[1]) * f, c[2] + (q[2] - c[2]) * f]; }); }
  // Belts in the grooves, down to pins; bags on the skirt.
  for (let q = 1; q < n; q += 1) { const x = -rx + 2 * rx * q / n, line = []; for (let j = 0; j <= 20; j++) { const p = skin(x, j / 20); line.push([p[0], p[1] + 0.02, p[2] + (p[2] > cz ? 0.02 : -0.02)]); } if (!line.some(hole)) B.sweep(belt, line, 0.028, {n: 5, grid: 9}); }
}

// ---------- light and life ----------

/** A gas heater: a drum with a glowing grille, a hood, a pipe, a kettle on it. Its solid is a box 1 × 1.1 × 1 m. */
export function heater(B, s, {power = 1} = {}) {
  const c = [(s.min[0] + s.max[0]) / 2, 0, (s.min[2] + s.max[2]) / 2];
  B.at(c, 20, () => {
    for (let i = 0; i < 3; i++) { const a = i * 2.094; B.tube('graphite', [Math.cos(a) * 0.52, 0, Math.sin(a) * 0.52], [Math.cos(a) * 0.36, 0.3, Math.sin(a) * 0.36], 0.03, {n: 6}); }
    B.lathe('graphite', [0, 0, 0], [[0.001, 0.22], [0.42, 0.22], [0.47, 0.3], [0.47, 0.36], [0.4, 0.38]], {n: 26});
    B.lathe(['heat', {glow: 3.2}], [0, 0, 0], [[0.375, 0.38], [0.375, 0.82]], {n: 26});
    for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; B.tube('graphite', [Math.sin(a) * 0.43, 0.36, Math.cos(a) * 0.43], [Math.sin(a) * 0.43, 0.84, Math.cos(a) * 0.43], 0.013, {n: 5, caps: false}); }
    for (const y of [0.5, 0.67]) B.sheet('graphite', 24, 1, (u, v) => { const a = u * Math.PI * 2; return [Math.sin(a) * 0.437, y + v * 0.02, Math.cos(a) * 0.437]; }, {two: true});
    B.lathe('graphite', [0, 0, 0], [[0.40, 0.82], [0.48, 0.84], [0.5, 0.9], [0.44, 0.97], [0.12, 1.02], [0.001, 1.02]], {n: 26});
    B.lathe(['orange', {rough: 0.25}], [0.14, 1.0, 0.08], [[0.001, 0], [0.1, 0], [0.11, 0.03], [0.1, 0.1], [0.05, 0.15], [0.001, 0.16]], {n: 18}); B.sweep(['orange', {rough: 0.25}], [[0.24, 1.06, 0.08], [0.29, 1.12, 0.08], [0.31, 1.16, 0.08]], 0.014, {n: 6});
  });
  B.emitters.push({p: B.P([c[0], 0.62, c[2]]), n: null, r: 0.52, I: HEAT.map((v) => v * 26 * power)});
  B.halo([c[0], 0.62, c[2]], HEAT, 3.6, {k: 0.5});
  B.light([c[0], 0.9, c[2] + 0.0], HEAT, 16 * power, 9);
}

/** A string of lamps between two points. */
export function lampString(B, a, b, {n = 9, sag = 0.8, color = WARM, mat = 'warm', I = 0.32, size = 0.05, k = 0.45} = {}) {
  cable(B, a, b, {sag, r: 0.009, n: 12});
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n, p = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t) - 0.09, a[2] + (b[2] - a[2]) * t];
    B.tube('dark', p, [p[0], p[1] + 0.09, p[2]], 0.016, {n: 5}); B.ball([mat, {glow: 5}], [p[0], p[1] - 0.04, p[2]], size, {n: 8, rows: 5});
    B.halo([p[0], p[1] - 0.04, p[2]], color, 0.75, {k}); B.shineAt([p[0], p[1] - 0.12, p[2]], color, I, {r: 0.05});
  }
}

/** Flat round lamps that hang over a yard on a wire from a to b, at the shares `at` of its length: a wide pool of light under each. */
export function wireLamps(B, a, b, {at = [0.5], sag = 1.6, I = 700, tone = COLD, mat = 'cold', angle = 66, r = 0.34} = {}) {
  cable(B, a, b, {sag, r: 0.014, n: 18});
  for (const t of at) {
    const p = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t) - 0.62, a[2] + (b[2] - a[2]) * t];
    B.tube('dark', [p[0], p[1] + 0.2, p[2]], [p[0], p[1] + 0.62, p[2]], 0.016, {n: 5, grid: 9});
    B.lathe('dark', p, [[r, 0], [r * 0.98, 0.05], [r * 0.8, 0.1], [r * 0.4, 0.15], [0.05, 0.2], [0.001, 0.22]], {n: 18, two: true});
    B.tube([mat, {glow: 5}], [p[0], p[1] + 0.012, p[2]], [p[0], p[1] - 0.012, p[2]], r * 0.86, {n: 16, grid: 9});
    B.halo([p[0], p[1] - 0.08, p[2]], tone, 1.9, {k: 0.6}); B.shineAt([p[0], p[1] - 0.2, p[2]], tone, I, {dir: [0, -1, 0], angle, r: r * 0.7});
  }
}

/** A tall pole with a pennant on a rod: `h` metres. yaw: where the cloth points. */
export function pennant(B, x, z, h, yaw, colors, {L = 3.4, w = 1.0, lamp = true, seed = 0, pole = 'white'} = {}) {
  B.at([x, 0, z], yaw, () => {
    B.tube(pole, [0, 0, 0], [0, h, 0], 0.075, {r2: 0.035, n: 8, grid: 4});
    B.box('dark', [-0.2, 0, -0.2], [0.2, 0.22, 0.2], {cut: 0.04}); for (let i = 0; i < 3; i++) { const a = i * 2.094 + 0.5; B.tube('steel', [Math.cos(a) * 1.5, 0, Math.sin(a) * 1.5], [0, h * 0.42, 0], 0.01, {n: 4, caps: false, grid: 9}); }
    B.tube('steel', [0, h - 0.12, 0], [L + 0.1, h - 0.18, 0], 0.016, {n: 5, grid: 9});
    const f = (k, z0) => (u, v) => { const X = u * L, half = w * (1 - 0.72 * u); return [X + 0.03, h - 0.16 - (v * half + (k ? 0 : 0)), z0 + 0.10 * Math.sin(u * 7 + seed) * u + 0.06 * Math.sin(v * 5 + u * 9 + seed)]; };
    // Two colours: the upper field and the hem.
    B.sheet(colors[0], 20, 4, (u, v) => f(0, 0)(u, v * 0.62), {two: true}); B.sheet(colors[1], 20, 3, (u, v) => f(0, 0)(u, 0.62 + v * 0.38), {two: true});
    if (lamp) { B.box('amber', [-0.05, h, -0.05], [0.05, h + 0.12, 0.05], {cut: 0.02}); B.halo([0, h + 0.08, 0], AMBER, 1.3, {k: 0.5}); }
  });
}

/** An upright tank for water in a box's place. */
export function tank(B, s, {mat = 'white', name = 'ВОДА', band = ['teal', {tint: 1.8}]} = {}) {
  const c = [(s.min[0] + s.max[0]) / 2, 0, (s.min[2] + s.max[2]) / 2], r = (s.max[0] - s.min[0]) / 2, h = s.max[1];
  B.lathe(mat, c, [[r * 0.9, 0.25], [r * 0.98, 0.3], [r * 0.98, h - 0.55], [r * 0.9, h - 0.28], [r * 0.55, h - 0.06], [0.001, h]], {n: 32}); B.tube('dark', [c[0], 0, c[2]], [c[0], 0.28, c[2]], r * 0.86, {n: 28});
  B.lathe(band, c, [[r * 0.99, h * 0.62], [r * 0.99, h * 0.72]], {n: 32});
  for (const y of [0.8, h * 0.5, h - 0.7]) B.lathe('dark', c, [[r * 0.985, y], [r * 1.005, y + 0.02], [r * 1.005, y + 0.06], [r * 0.985, y + 0.08]], {n: 32});
  B.label(name, [c[0], h * 0.44, c[2] + r * 0.995], [0, 0, 1], 1.3, 0.5, {fg: '#0f5b70', bg: null, weight: 800});
  B.pipe('steel', [[c[0] + r * 0.5, h - 0.3, c[2]], [c[0] + r * 0.5, h + 0.25, c[2]], [c[0] + r * 1.12, h + 0.25, c[2]], [c[0] + r * 1.12, 0.35, c[2]], [c[0] + r * 1.12, 0.35, c[2] + 0.9]], 0.05, {n: 8, bend: 0.2});
}

/** Tools hung on a board: spanners, a hammer, a saw, coils. In the frame of `facing`, the board w × h from y0. */
export function toolWall(B, w, y0, h, {seed = 1, mat = ['teal', {tint: 0.9}]} = {}) {
  const R = rng(seed);
  B.box(mat, [-w / 2, y0, 0], [w / 2, y0 + h, 0.03], {cut: 0.008, grid: 0.5});
  for (let x = -w / 2 + 0.14; x < w / 2 - 0.1; x += 0.17 + R() * 0.05) for (let row = 0; row < Math.floor(h / 0.42); row++) {
    const y = y0 + h - 0.12 - row * 0.42, k = Math.floor(R() * 5), L = 0.2 + R() * 0.12;
    if (R() < 0.12) continue;
    B.tube('steel', [x, y + 0.02, 0.03], [x, y + 0.02, 0.06], 0.006, {n: 5});
    if (k === 0) { B.box('steel', [x - 0.012, y - L, 0.036], [x + 0.012, y, 0.046], {cut: 0}); B.tube('steel', [x, y - L, 0.036], [x, y - L, 0.048], 0.028, {n: 8}); B.tube('steel', [x, y, 0.036], [x, y, 0.048], 0.024, {n: 8}); } else if (k === 1) { B.tube('wood', [x, y - L, 0.05], [x, y - 0.02, 0.05], 0.013, {n: 6}); B.box('dark', [x - 0.055, y - 0.03, 0.032], [x + 0.055, y + 0.02, 0.07], {cut: 0.006}); } else if (k === 2) { B.tube([['orange', 'yellow', 'blanket'][Math.floor(R() * 3)], {}], [x, y - 0.1, 0.05], [x, y, 0.05], 0.017, {n: 7}); B.tube('steel', [x, y - 0.1 - L * 0.7, 0.05], [x, y - 0.1, 0.05], 0.005, {n: 5}); } else if (k === 3) { B.sheet('rubber', 16, 4, (u, v) => { const a = u * Math.PI * 2, b = v * Math.PI * 2; return [x + Math.sin(a) * (0.075 + 0.014 * Math.cos(b)), y - 0.08 + Math.cos(a) * (0.075 + 0.014 * Math.cos(b)), 0.05 + 0.014 * Math.sin(b)]; }, {two: true}); } else { B.box(['orange', {tint: 0.9}], [x - 0.02, y - 0.12, 0.034], [x + 0.02, y, 0.066], {cut: 0.006}); B.box('steel', [x - 0.03, y - L - 0.05, 0.044], [x + 0.03, y - 0.12, 0.05], {cut: 0}); }
  }
  void facing; void clutter;
}

// ---------- a vault with a hard front ----------

/**
 * An inflated vault over a pod's box: its axis runs north–south, the hard
 * front stands in the south. Ribs a metre wide, belts between them, a fat
 * collar round the front and a line of light inside it.
 */
export function vault(B, D, {mat = 'quilt', stripe = null, belt = 'graphite', collar = 'white', glow = 'warm', front = ['pale', {tint: 0.95}], fat = 0.75, rise = 1.05} = {}) {
  const {min: a, max: b} = D, W = b[0] - a[0], rx = W / 2 + fat, H = b[1] + rise, cx = (a[0] + b[0]) / 2, z1 = b[2], z0 = a[2] - 0.6, L = z1 - z0, n = Math.max(4, Math.round(L / 1.15)), e = 4.6, seg = 4, arc = 34;
  const pw = (v, q) => Math.sign(v) * Math.abs(v) ** q;
  const arch = (t, k = 1) => { const f = t * Math.PI; return [-pw(Math.cos(f), 2 / e) * rx * k, pw(Math.sin(f), 2 / e) * H * k]; };
  const skin = (t, v) => { const end = Math.max(0, v - 0.84) / 0.16, k = (1 - 0.55 * end ** 2.6) * (1 + 0.026 * Math.abs(Math.sin(v * n * Math.PI)) - 0.012), [x, y] = arch(t, k); return [cx + x, Math.max(-0.06, y - 0.05), z1 - v * L]; };
  const nu = n * seg, m1 = B.mat(mat), m2 = stripe ? B.mat(stripe) : m1, id = [];
  const G = Array.from({length: nu + 1}, (_, j) => Array.from({length: arc + 1}, (_q, i) => skin(i / arc, j / nu)));
  for (let j = 0; j <= nu; j++) { id.push([]); for (let i = 0; i <= arc; i++) { const du = vec.sub(G[j][Math.min(arc, i + 1)], G[j][Math.max(0, i - 1)]), dv = vec.sub(G[Math.min(nu, j + 1)][i], G[Math.max(0, j - 1)][i]); id[j].push(B.v(G[j][i], vec.norm(vec.cross(du, dv)), stripe && Math.floor((j + 0.5) / seg) % 4 === 1 ? m2 : m1)); } }
  for (let j = 0; j < nu; j++) for (let i = 0; i < arc; i++) { B.t(id[j][i], id[j][i + 1], id[j + 1][i + 1]); B.t(id[j][i], id[j + 1][i + 1], id[j + 1][i]); }
  // The back end: a drum of cloth.
  B.sheet(mat, arc, 3, (u, v) => { const p = G[nu][Math.round((1 - u) * arc)], c = [cx, H * 0.3, z0]; return [p[0] + (c[0] - p[0]) * v, p[1] + (c[1] - p[1]) * v, z0 - 0.35 * Math.sin(v * Math.PI / 2)]; });
  // Belts in the grooves, their pins, bags along the skirt.
  for (let q = 1; q < n; q++) { const v = q / n, line = Array.from({length: 23}, (_, i) => { const p = skin(i / 22, v), d = [p[0] - cx, p[1] - H * 0.3]; const l = Math.hypot(...d) || 1; return [p[0] + d[0] / l * 0.03, p[1] + d[1] / l * 0.03, p[2]]; }); B.sweep(belt, line, 0.026, {n: 5, grid: 9}); for (const k of [-1, 1]) { const x = cx + k * (rx + 0.02) * (v > 0.84 ? 1 - 0.55 * ((v - 0.84) / 0.16) ** 2.6 : 1); B.box('dark', [x - 0.09, 0, z1 - v * L - 0.09], [x + 0.09, 0.16, z1 - v * L + 0.09], {cut: 0.03}); } }
  // The front: what the box's own wall does not cover, up to the arch.
  const top = (x) => H * Math.max(0, 1 - Math.abs(x / rx) ** e) ** (1 / e) - 0.05, z = z1 - 0.03;
  for (const [x0, x1, y0] of [[-W / 2, W / 2, b[1]], [-rx + 0.02, -W / 2, 0], [W / 2, rx - 0.02, 0]]) B.sheet(front, Math.max(3, Math.round((x1 - x0) / 0.8)), 3, (u, v) => { const x = x0 + (x1 - x0) * u; return [cx + x, y0 + (Math.max(y0 + 0.01, top(x)) - y0) * v, z]; }, {flat: true});
  const ring = (k, dz) => Array.from({length: 41}, (_, i) => { const [x, y] = arch(i / 40, k); return [cx + x, Math.max(0.02, y - 0.05), z1 + dz]; });
  B.sweep(collar, ring(1.004, 0.02), 0.19, {n: 9, grid: 1.4}); B.sweep([glow, {glow: 5}], ring(0.965, 0.12), 0.035, {n: 6, grid: 1.4});
  // The line of light works as lamps along the arch.
  const c = B.mat(glow).c, pts = ring(0.955, 0.24); for (let i = 3; i < 40; i += 5) B.shineAt(pts[i], c, 6.5, {r: 0.05});
  B.box('dark', [cx - W / 2, 0, z1 - 0.02], [cx + W / 2, 0.12, z1 + 0.03], {cut: 0.01, grid: 1.4});
}
