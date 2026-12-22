// «Ржавая»: the hull of an old hauler lies on its belly between the rocks. Its
// skin is gone in the east: ribs stand there like those of a whale, and cloth
// is stretched between them. Red light under everything, cold screens inside:
// a market that is not on any map. The rust is paint and light, not dirt.
import {interior, doors, standard, shell, frame, windowIn, dock, bay, loader, ground, strip, pendant, bulkhead, bigSign, facing, cable, clutter, mug, bottle, boots, coat, crate, bench, WARM, COLD, AMBER, RED, CYAN, FLOOR} from './common.mjs';
import {rock, cliff, scatter, heap, heater, lampString, toolWall} from './field.mjs';
import {wheel} from './garrison.mjs';

const RUST = ['ribs', {color: [.36, .115, .045], rough: 0.62}], RUST2 = ['wall', {color: [.27, .085, .036], rough: 0.6}], BONE = ['wall', {color: [.46, .40, .31], rough: 0.7}], DARK = 'graphite';
const byId = (list) => Object.fromEntries(list.map((s) => [s.id, s]));
const PINK = [1, .16, .22];

export function raiders(B, P) {
  const S = byId(P.spots), Q = byId(P.solids), D = byId(P.decor.filter((d) => d.kind === 'building'));
  B.haze = [0.12, 0.045, 0.03, 0.008]; B.low = [0.06, 0.053, 0.046]; B.sky = [0.024, 0.024, 0.03];

  // ----- the rocks that hide it
  B.part('far', {sun: 1, cast: true, far: true, grid: 1.7});
  [1, 2, 3, 4, 5, 6, 7].forEach((i) => cliff(B, Q[`rock_${i}`], {seed: 20 + i * 3, cell: [3.2, 2.8, 2.8, 2.9, 3.2, 2.2, 2.3][i - 1], rough: [2.2, 2.0, 1.7, 2.1, 2.0, 1.6, 1.6][i - 1]}));

  hull(B, D.hull, Q);
  ribs(B, Q);
  const porch = D.main_lock_porch;
  B.part('far');
  shell(B, porch, {wall: BONE, low: ['hazard', 0.3], roof: DARK, skip: 'z', grid: 0.6});
  B.box(DARK, [porch.min[0] - 0.1, porch.max[1], porch.min[2]], [porch.max[0] + 0.1, porch.max[1] + 0.12, porch.max[2] + 0.4], {cut: 0.03, grid: 1});
  facing(B, [(porch.min[0] + porch.max[0]) / 2, porch.max[1] + 0.5, porch.max[2] + 0.3], 180, () => bigSign(B, 'ТРЮМ', 1.9, 0.5, {glow: 2.2, fg: '#ff5a4a', accent: 'red', board: DARK, far: false}));
  B.shineAt([(porch.min[0] + porch.max[0]) / 2, porch.max[1] + 0.3, porch.max[2] + 0.9], PINK, 14, {r: 0.2});
  B.lamp('warm', [porch.min[0] + 0.3, porch.max[1] - 0.02, porch.max[2] + 0.14], [porch.max[0] - 0.3, porch.max[1] - 0.004, porch.max[2] + 0.28], {power: 200, cut: 0});

  // ----- the yard
  B.part('yard', {sun: 1, cast: true, near: 420, grid: 1.1});
  heater(B, Q.heater, {power: 1.3});
  dock(B, S.dock_1, 'X'); loader(B, S.loader_1, Q.loader_1_post); bay(B, S.park_1, 1); bay(B, S.park_2, 2);
  yard(B, P, Q, S);
  const rooms = P.rooms;
  standard(B, P, {
    at: (p) => (rooms.some((r) => p[0] > r.min[0] && p[0] < r.max[0] && p[2] > r.min[2] && p[2] < r.max[2]) ? {name: 'in', near: 34, grid: 0.4} : {name: 'yard'}),
    mast: {mat: 'warm', I: 700, tone: WARM, pole: RUST2, beacon: false}, tables: {top: ['wood', {tint: 0.8}]}, chairs: {mat: ['blanket', {color: [.35, .06, .04]}]}, beds: {frameMat: ['wood', {tint: 0.65}], blanket: ['blanket', {color: [.24, .05, .035]}], mess: 1.2}, lockers: {mat: RUST2},
    terminals: {'*': {mat: DARK, accent: 'red'}, raiders_market: {mat: RUST2, accent: 'red', name: 'ЧЁРНЫЙ РЫНОК'}, raiders_registry: {mat: 'black', accent: 'cyan', name: 'РЕЕСТР: ВЗЛОМ'}, raiders_jobs: {mat: DARK, accent: 'amber', name: 'ДЕЛА'}},
  });

  // ----- inside the hull
  const base = {part: 'in', near: 34, grid: 0.45, floorGrid: 0.42, wall: ['wall', {color: [.33, .30, .26]}], low: [RUST2, 1.0], ceil: ['ribs', {color: [.24, .22, .20]}], floor: ['plate', {color: [.17, .155, .14], pattern: 'paint', rough: 0.42}], fill: [0.115, 0.082, 0.066]};
  interior(B, D.hull, P, {den: {...base, fill: [0.13, 0.095, 0.064], floor: ['wood', {color: [.24, .155, .095], rough: 0.5}], dress: den}, market_room: {...base, dress: hold}});
  interior(B, porch, P, {'*': {...base, grid: 0.4, dress: (b, r) => { const x = (r.min[0] + r.max[0]) / 2, z = (r.min[2] + r.max[2]) / 2; strip(b, [x - 0.5, r.max[1], z], [x + 0.5, r.max[1], z], {mat: ['red', {glow: 4}], w: 0.2, power: 60}); b.probe('in', [x, 1.2, z]); }}}, {opens: D.hull.opens});
  doors(B, P, {'*': {mat: RUST2, sun: 0}, main_lock_out: {mat: ['orange', {tint: 0.6}]}, den_door: {mat: BONE, sun: 0}});
  B.part('in');
  for (const o of D.hull.opens.filter((q) => q.as === 'window')) windowIn(B, o, {mat: DARK, bars: 2});

  ground(B, -52, -52, 58, 62, [D.hull, porch], 1.5);
  for (const w of [S.dock_1.path, S.dock_1.out]) B.ruts(w, 2.9, 0.9);
  B.ruts([[6, 34], [8, 10], [9, -14], [9, -34]], 1.9, 0.8); B.ruts([[2, 40], [14, 14], [17, -12], [16, -34]], 1.9, 0.6);
  for (const [x, z, r] of [[-4, -11.6, 3.8], [-17, -24.5, 4], [24, -39, 4.5], [31, -2, 4], [7, 40, 2.6], [-36, 8, 2.6]]) B.trodden(x, z, r, r * 0.8, 0.6);
  B.figures = {raiders_fence: 'woman', raiders_hacker: 'traveller', raiders_player: 'coat', raiders_mechanic: 'mechanic'}; B.noPeople = new Set(['raiders_guard_3']);
  B.walks = [{a: [44, -34], b: [39, -14], n: 1, v: 0.9, figure: 'stoker', suit: true}, {a: [-32, -23], b: [-2, -24.5], n: 1, v: 1.0, figure: 'coat', suit: true}, {a: [2, -26], b: [34, -25], n: 1, v: 0.9, figure: 'docker', suit: true}];
}

// ---------- the hauler ----------

/** Its cross-section (y over z): a belly with straight flanks and a rounded back. t 0 the south foot … 1 the north foot. */
const RIB = (t, w, h) => { const f = t * Math.PI, e = 3.0, p = (v, q) => Math.sign(v) * Math.abs(v) ** q; return [p(Math.cos(f), 2 / e) * w, p(Math.sin(f), 2 / e) * h]; };

function hull(B, D, Q) {
  const {min: a, max: b} = D, cz = -37;
  B.part('far');
  // The living part: the box's own flanks, plates over them, a rounded back, a broken nose in the west.
  shell(B, D, {wall: RUST, low: [RUST2, 1.0], roof: null, grid: 0.9});
  const skin = (x, t) => { const [z, y] = RIB(t, 7.6, 8.6); return [x, y, cz + z]; };
  for (let i = 0; i < 9; i++) { const x0 = a[0] + 4 * i, x1 = x0 + 3.94; const m = i % 4 === 2 ? BONE : i % 3 === 1 ? ['ribs', {color: [.29, .20, .13]}] : RUST; B.sheet(m, 3, 16, (u, v) => { const t = 0.255 + 0.49 * v; return skin(x0 + (x1 - x0) * u, t); }, {two: true}); }
  // Hoops between the plates, sticking out; a keel beam on the back.
  for (let i = 0; i <= 9; i++) { const x = Math.min(b[0] - 0.1, a[0] + 4 * i); B.sweep(DARK, Array.from({length: 15}, (_, k) => { const [z, y] = RIB(0.2 + 0.6 * k / 14, 7.75, 8.76); return [x, y, cz + z]; }), 0.16, {n: 6, grid: 2}); }
  B.box(RUST2, [a[0] - 1.2, 8.55, cz - 0.4], [30.6, 9.15, cz + 0.4], {cut: 0.12, grid: 2.4});
  // The nose: a bulkhead with torn stringers.
  B.sheet(['ribs', {color: [.20, .15, .12]}], 18, 5, (u, v) => { const [z, y] = RIB(u, 7.6 * (1 - v), 8.6 * (1 - v)); return [a[0] - 0.02 - 0.4 * Math.sin(v * 1.5), Math.max(0, y), cz + z]; }, {two: true});
  for (let i = 0; i < 9; i++) { const [z, y] = RIB(0.08 + i * 0.105, 7.5, 8.5); B.tube(DARK, [a[0], y, cz + z], [a[0] - 1.6 - (i * 5 % 4) * 0.7, y - 0.3 * (i % 3), cz + z * 1.03], 0.11, {n: 5, r2: 0.04, grid: 2}); }
  // Paint of the old owner, a new sign over it.
  B.label('ПОВОЗКА-6', [-39.2, 5.2, b[2] + 0.02], [0, 0, 1], 5.6, 0.9, {fg: '#cbb89a', bg: null, weight: 800});
  B.label('mark', [-12.4, 4.9, b[2] + 0.02], [0, 0, 1], 3.0, 2.4, {bg: null, draw: skull, glow: 0.35, far: true, part: 'signs'});
  // Bolted patches, brackets with lamps, a pipe that smokes no more, boxes of the machines on the ground.
  for (const [x, y, w, h, m] of [[-41, 2.6, 1.8, 1.3, BONE], [-30.4, 3.6, 2.2, 1.4, ['wall', {color: [.12, .17, .18]}]], [-24.6, 2.5, 1.6, 1.9, BONE], [-10.6, 2.0, 1.4, 1.2, ['orange', {tint: 0.45}]]]) { B.box(m, [x - w / 2, y - h / 2, b[2]], [x + w / 2, y + h / 2, b[2] + 0.05], {cut: 0.015, grid: 0.8}); for (const i of [-1, 1]) for (const j of [-1, 1]) B.tube('steel', [x + i * (w / 2 - 0.12), y + j * (h / 2 - 0.12), b[2] + 0.05], [x + i * (w / 2 - 0.12), y + j * (h / 2 - 0.12), b[2] + 0.075], 0.03, {n: 6}); }
  for (const [x, m] of [[-41.8, 'red'], [-29, 'warm'], [-23, 'red'], [-10, 'warm']]) facing(B, [x, 4.15, b[2]], 180, () => bulkhead(B, {mat: m === 'red' ? ['red', {glow: 5}] : 'warm', power: m === 'red' ? 420 : 620, halo: 1.1}));
  B.pipe('steel', [[-26.6, 0.2, b[2] + 0.25], [-26.6, 5.8, b[2] + 0.25], [-26.6, 7.7, b[2] - 1.0], [-26.6, 10.2, b[2] - 1.0]], 0.16, {n: 10, bend: 0.5, grid: 2}); B.tube(DARK, [-26.6, 10.2, b[2] - 1.0], [-26.6, 10.7, b[2] - 1.0], 0.26, {n: 12});
  for (let i = 0; i < 3; i++) B.box(['steel', {tint: 0.8}], [-43 + i * 1.5, 0, b[2] + 0.1], [-41.8 + i * 1.5, 1.2 + (i % 2) * 0.4, b[2] + 1.1], {cut: 0.05, grid: 0.8});
  void Q;
}

function ribs(B, Q) {
  // Five hoops of the lost hold: the feet are the solids, the arches close over them.
  B.part('far');
  for (let i = 0; i < 5; i++) {
    const x = 2 + i * 7, h = [9.4, 9.6, 9.5, 9.2, 8.6][i], broken = i === 4;
    const arch = (t) => { const [z, y] = RIB(t, 7.35, h); return [x, y, -38 + z]; };
    for (const [t0, t1] of broken ? [[0, 0.36], [0.62, 1]] : [[0, 1]]) for (const dx of [-0.26, 0.26]) B.sweep(RUST2, Array.from({length: 17}, (_, k) => { const p = arch(t0 + (t1 - t0) * k / 16); return [p[0] + dx, Math.max(0, p[1]), p[2]]; }), 0.2, {n: 6, grid: 1.6});
    for (let k = 1; k < 14; k++) { const t = k / 14; if (broken && t > 0.36 && t < 0.62) continue; const p = arch(t); B.box(DARK, [x - 0.3, p[1] - 0.12, p[2] - 0.12], [x + 0.3, p[1] + 0.12, p[2] + 0.12], {cut: 0.03}); }
    for (const s of ['a', 'b']) { const {min: a, max: b} = Q[`rib_${i + 1}_${s}`]; B.box(RUST2, [a[0], 0, a[2]], [b[0], 1.5, b[2]], {cut: 0.08, grid: 0.8}); B.box('hazard', [a[0] - 0.01, 1.5, a[2] - 0.01], [b[0] + 0.01, 1.8, b[2] + 0.01], {cut: 0.02}); }
  }
  // Stringers from rib to rib, some torn.
  for (const [t, n] of [[0.18, 4], [0.32, 3], [0.68, 4], [0.82, 4]]) for (let i = 0; i < n; i++) { const [z, y] = RIB(t, 7.35, 9.4); B.tube(DARK, [2 + i * 7, y, -38 + z], [9 + i * 7, y - (i === 3 ? 0.25 : 0), -38 + z], 0.09, {n: 5, grid: 2}); }
  // Cloth between the ribs under the awning's box, sagging, of three old colours.
  const C = [['cloth', {color: [.40, .13, .05]}], ['cloth', {color: [.33, .28, .20]}], ['cloth', {color: [.12, .19, .18]}], ['cloth', {color: [.42, .30, .11]}]];
  for (let i = 0; i < 4; i++) B.sheet(C[i], 10, 12, (u, v) => [2 + i * 7 + 7 * u, 5.9 - 0.62 * 4 * u * (1 - u) * (0.6 + 0.4 * Math.sin(v * 3.1)) - 0.25 * Math.sin(v * Math.PI), -43.9 + 11.9 * v], {two: true});
  for (let i = 0; i <= 4; i++) B.tube('steel', [2 + i * 7, 5.95, -43.9], [2 + i * 7, 5.95, -32.0], 0.05, {n: 6, grid: 2});
  for (let i = 0; i < 4; i++) for (const z of [-41, -35]) { const x = 5.5 + i * 7; B.box(DARK, [x - 0.7, 5.05, z - 0.12], [x + 0.7, 5.15, z + 0.12], {cut: 0.02}); B.lamp(i % 2 ? ['red', {glow: 5}] : 'warm', [x - 0.65, 5.03, z - 0.09], [x + 0.65, 5.052, z + 0.09], {power: i % 2 ? 130 : 170, cut: 0}); for (const k of [-0.6, 0.6]) B.tube('steel', [x + k, 5.15, z], [x + k, 5.6, z], 0.008, {n: 4}); }
}

// ---------- the yard ----------

function yard(B, P, Q, S) {
  B.part('yard');
  // The workshop under the ribs: a board of tools, a stripped buggy, wheels, drums.
  facing(B, [25.4, 0, -43.0], 180, () => { toolWall(B, 4.2, 1.1, 1.3, {seed: 9, mat: RUST2}); B.lamp('warm', [-1.9, 2.5, 0.2], [1.9, 2.515, 0.27], {power: 90, cut: 0}); for (const x of [-2.1, 2.1]) B.box(DARK, [x - 0.06, 0, -0.06], [x + 0.06, 2.6, 0.06], {cut: 0.01}); });
  buggy(B, [21.5, 0, -33.8], 72);
  for (let i = 0; i < 4; i++) wheel(B, [29.8, 0.18 + i * 0.36, -42.6], 0.55, 0.34); wheel(B, [30.6, 0.56, -41.2], 0.55, 0.34, 20);
  for (const [x, z, m] of [[0.9, -43.2, ['orange', { tint: 0.7}]], [1.7, -43.3, 'teal'], [1.2, -42.5, RUST2], [29.0, -33.0, 'teal'], [29.9, -33.3, ['yellow', {tint: 0.6}]]]) { B.tube(m, [x, 0, z], [x, 0.9, z], 0.32, {n: 18, grid: 0.6}); for (const y of [0.02, 0.3, 0.6, 0.88]) B.lathe(DARK, [x, y, z], [[0.33, -0.015], [0.342, 0], [0.33, 0.015]], {n: 18}); }
  // The black market shows its goods under a net: crates with their lids off, a rack of old suits.
  lampString(B, [-16, 4.3, -29.3], [2, 5.6, -31.6], {n: 14, sag: 1.0, I: 0.7, mat: ['red', {glow: 5}], color: RED}); lampString(B, [-7.9, 4.8, -29.6], [-4, 3.3, -7.6], {n: 14, sag: 0.9, I: 0.8}); lampString(B, [2, 6.4, -31.0], [-4, 3.3, -7.6], {n: 16, sag: 1.2, I: 0.8});
  B.tube('steel', [-4, 0, -7.6], [-4, 3.4, -7.6], 0.05, {n: 8, grid: 1}); B.box('concrete', [-4.25, 0, -7.85], [-3.75, 0.2, -7.35], {cut: 0.04});
  for (const [x, z, w, yaw] of [[-8.6, -14.6, 1.6, 20], [-8.0, -8.6, 1.4, -34]]) B.at([x, 0, z], yaw, () => { B.box(RUST2, [-w / 2, 0, -0.45], [w / 2, 0.5, 0.45], {cut: 0.03}); B.cushion(['sacks', {tint: 1.1}], [0, 0.56, 0], [w * 0.8, 0.24, 0.7], 8, {p: 4, py: 2.4, n: 14, rows: 6}); });
  // The way in: two signs that say to turn round, spikes, a lamp of the lookout.
  facing(B, [-7.6, 0, 46.5], 168, () => { for (const x of [-0.9, 0.9]) B.tube('wood', [x, 0, 0], [x, 2.3, 0], 0.05, {n: 6}); B.box(['wood', {tint: 0.8}], [-1.3, 1.2, 0.04], [1.3, 2.2, 0.09], {cut: 0.01, grid: 0.6}); B.label('ТУПИК.\nРАЗВОРАЧИВАЙСЯ', [0, 1.7, 0.095], [0, 0, 1], 2.4, 0.86, {fg: '#e9d9bd', bg: null, weight: 800}); });
  for (const [x, z, k] of [[6.4, 47, 1], [8.6, 46, -1], [-10.4, 45, 1], [10.6, 44.4, 1]]) for (let i = 0; i < 3; i++) { const a = i * 2.094 + x; B.tube(RUST2, [x - Math.cos(a) * 0.7, 0.05, z - Math.sin(a) * 0.7], [x + Math.cos(a) * 0.7, 1.15, z + Math.sin(a) * 0.7], 0.06, {n: 5}); void k; }
  for (const [x, z] of [[-7, 58], [7, 58], [-6.4, 38], [6.4, 32]]) { B.tube(DARK, [x, 0, z], [x, 0.7, z], 0.05, {n: 7}); B.box(['red', {glow: 5}], [x - 0.045, 0.7, z - 0.045], [x + 0.045, 0.78, z + 0.045], {cut: 0.01}); B.halo([x, 0.8, z], RED, 0.9, {k: 0.45}); B.shineAt([x, 0.95, z], RED, 1.2, {r: 0.04}); }
  // Plates of the lost skin stuck in the ground; stones.
  for (const [x, z, y, w, h] of [[36.6, -33.6, 34, 3.4, 2.2], [40.2, -29.4, 60, 2.6, 1.6], [-3.4, -40.6, 80, 3.0, 2.6], [46, 6, -20, 4, 2.4], [-46, -20, 100, 3.6, 2.0]]) B.at([x, -0.2, z], y, () => B.sheet(['ribs', {color: [.30, .13, .07]}], 6, 4, (u, v) => [(u - 0.5) * w, v * h * (1 - 0.25 * Math.sin(u * 5)), 0.45 * Math.sin(u * 2.6) * (0.3 + v)], {two: true}));
  scatter(B, [[-46, 2, 6, 12, 0.6], [44, 8, 8, 12, 0.7], [-40, 26, 8, 10, 0.6], [50, 28, 7, 10, 0.6], [-22, 52, 6, 8, 0.5], [38, -46, 5, 9, 0.5], [16, 52, 8, 8, 0.4], [-48, -26, 4, 7, 0.45]], {seed: 33});
  heap(B, 37, -40, 2.6, 1.0, {seed: 3, stones: 14}); heap(B, -47.6, -12, 2.2, 0.8, {seed: 6, stones: 12});
  for (const [x, z] of [[-4, -11.4], [-19.4, -24.6], [7.4, 40], [44, -34], [-36, 8], [24, 6], [9, -34], [25.4, -40.4], [-32, -23], [34, -25], [0, 20], [16, -30], [28, -2]]) B.probe('out', [x, 1.2, z], 1);
  B.light([-4, 1.4, -11.4], [1, .42, .14], 24, 10); B.light([5.5, 4.7, -38], WARM, 36, 14); B.light([19.5, 4.7, -38], WARM, 36, 14); B.light([-17, 3, -27], PINK, 22, 10);
  void P; void Q; void S; void crate; void frame; void bench;
}
/** A buggy on blocks, half taken apart. */
function buggy(B, p, yaw) {
  B.at(p, yaw, () => {
    for (const x of [-0.75, 0.75]) B.pipe(['orange', {tint: 0.6}], [[x, 0.55, -1.7], [x, 0.55, 1.6], [x, 1.0, 1.75]], 0.05, {n: 7, bend: 0.15}); for (const z of [-1.7, -0.5, 0.7, 1.6]) B.tube(['orange', {tint: 0.6}], [-0.75, 0.55, z], [0.75, 0.55, z], 0.045, {n: 7});
    B.pipe(['orange', {tint: 0.6}], [[-0.7, 0.55, -0.6], [-0.62, 1.75, -0.2], [0.62, 1.75, -0.2], [0.7, 0.55, -0.6]], 0.045, {n: 7, bend: 0.2}); B.pipe(['orange', {tint: 0.6}], [[-0.7, 0.55, 1.0], [-0.62, 1.75, 0.8], [0.62, 1.75, 0.8], [0.7, 0.55, 1.0]], 0.045, {n: 7, bend: 0.2}); for (const x of [-0.62, 0.62]) B.tube(['orange', {tint: 0.6}], [x, 1.75, -0.2], [x, 1.75, 0.8], 0.04, {n: 7});
    B.box('dark', [-0.5, 0.5, 0.75], [0.5, 1.0, 1.5], {cut: 0.05}); B.cushion(['cloth', {color: [.10, .09, .08]}], [-0.3, 0.75, 0.25], [0.5, 0.2, 0.5], 0, {p: 5}); B.cushion(['cloth', {color: [.10, .09, .08]}], [-0.3, 1.05, 0.52], [0.5, 0.6, 0.16], 0, {p: 5});
    for (const [x, z, on] of [[-0.95, -1.3, 1], [0.95, -1.3, 0], [-0.95, 1.2, 1], [0.95, 1.2, 1]]) on ? wheel(B, [x, 0.48, z], 0.48, 0.3, 90) : B.box('wood', [x - 0.25, 0, z - 0.25], [x + 0.1, 0.5, z + 0.25], {cut: 0.02});
  });
}

// ---------- the rooms ----------

const probes = (B, r) => { const nx = Math.max(1, Math.round((r.max[0] - r.min[0]) / 4)), nz = Math.max(1, Math.round((r.max[2] - r.min[2]) / 4)); for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) B.probe('in', [r.min[0] + (r.max[0] - r.min[0]) * (i + 0.5) / nx, r.min[1] + 1.2, r.min[2] + (r.max[2] - r.min[2]) * (j + 0.5) / nz]); };
/** The hull's hoops inside: a frame every 4 m with a knee, cables along the ceiling. */
function frames(B, r, step = 4) {
  for (let x = Math.ceil((r.min[0] + 0.4) / step) * step; x < r.max[0] - 0.3; x += step) for (const [z, k] of [[r.min[2], 1], [r.max[2], -1]]) { B.box(RUST2, [x - 0.09, FLOOR, Math.min(z, z + k * 0.14)], [x + 0.09, r.max[1], Math.max(z, z + k * 0.14)], {cut: 0.02, grid: 0.6}); B.obox(RUST2, [x, r.max[1] - 0.28, z + k * 0.3], [0.16, 0.14, 0.78], 0, k * 45, 0, {cut: 0.02}); }
  for (let x = Math.ceil((r.min[0] + 0.4) / step) * step; x < r.max[0] - 0.3; x += step) B.box(RUST2, [x - 0.09, r.max[1] - 0.12, r.min[2]], [x + 0.09, r.max[1], r.max[2]], {cut: 0.02, grid: 0.6});
  for (const [dz, q, m] of [[0.7, 0.05, 'dark'], [0.86, 0.03, ['orange', {tint: 0.7}]], [0.98, 0.03, 'rubber']]) B.tube(m, [r.min[0], r.max[1] - 0.2, r.min[2] + dz], [r.max[0], r.max[1] - 0.2, r.min[2] + dz], q, {n: 7, grid: 1});
}

function den(B, r, P) {
  probes(B, r); frames(B, r);
  pendant(B, [-34, 2.02, -36], r.max[1], {r: 0.38, shade: ['blanket', {color: [.40, .06, .035]}], power: 260}); B.light([-34, 1.95, -36], WARM, 13, 9); B.light([-40, 2.4, -41], [1, .5, .3], 6, 7);
  // Berths: each behind a cloth, with its own bulb, a chest under it, treasures over it.
  P.spots.filter((s) => s.kind === 'bed').forEach((s, i) => {
    const x = s.pos[0]; facing(B, [x, 0, r.min[2]], 180, () => { B.box(['wood', {tint: 0.7}], [-0.6, 1.42, 0], [0.6, 1.46, 0.3], {cut: 0.006}); clutter(B, 1.1, 1.46, 0.28, {seed: 41 + i * 3, kinds: ['tin', 'book', 'jar', 'box'], fill: 0.85}); B.lamp(i % 2 ? 'warm' : ['amber', {glow: 5}], [-0.35, 1.4, 0.2], [0.35, 1.415, 0.25], {power: 60, cut: 0}); });
    B.label('плакат' + i, [x + 0.05, 2.15, r.min[2] + 0.02], [0, 0, 1], 0.8, 1.0, {draw: poster(i), rough: 0.6});
    const cx = x + 1.7; if (i < 3) { B.sheet(['cloth', {color: [[.26, .05, .035], [.10, .13, .12], [.34, .22, .07]][i]}], 30, 7, (u, v) => [cx + 0.05 * Math.sin(u * 58), 2.55 - v * 2.3, r.min[2] + 0.1 + u * (1.1 + i * 0.35)], {two: true}); B.tube('steel', [cx, 2.55, r.min[2]], [cx, 2.55, r.min[2] + 2.3], 0.014, {n: 6}); }
    boots(B, [x + (i % 2 ? -0.7 : 0.7), FLOOR, -40.7], 170 + i * 13, 'dark');
  });
  B.box(['blanket', {color: [.24, .07, .04]}], [-36.6, FLOOR, -38.2], [-31.4, FLOOR + 0.012, -33.8], {cut: 0, grid: 0.4}); B.box(['linen', {color: [.36, .27, .15]}], [-36.3, FLOOR + 0.012, -37.9], [-31.7, FLOOR + 0.016, -37.6], {cut: 0}); B.box(['linen', {color: [.36, .27, .15]}], [-36.3, FLOOR + 0.012, -34.4], [-31.7, FLOOR + 0.016, -34.1], {cut: 0});
  // A dart board, a flag over the window, jackets, cards and mugs on the table.
  B.at([-43.18, 1.75, -36.4], 90, () => { for (const [q, m] of [[0.26, 'black'], [0.21, ['linen', {}]], [0.14, ['red', {glow: 0}]], [0.07, ['linen', {}]], [0.03, ['red', {glow: 0}]]]) B.tube(m, [0, 0, 0], [0, 0, 0.03 + (0.26 - q) * 0.03], q, {n: 26}); for (const [x, y] of [[0.05, 0.08], [-0.09, 0.02], [0.02, -0.12]]) B.tube('steel', [x, y, 0.03], [x + 0.01, y + 0.02, 0.17], 0.006, {n: 5}); });
  B.label('флаг', [-39.6, 2.3, r.max[2] - 0.02], [0, 0, -1], 1.9, 1.2, {draw: flagArt, rough: 0.9}); facing(B, [-31.2, 0, r.max[2]], 0, () => { B.box(['wood', {tint: 0.7}], [-1.2, 1.72, 0], [1.2, 1.82, 0.03], {cut: 0.006}); [['cloth', {color: [.09, .08, .075]}], ['cloth', {color: [.33, .11, .05]}], ['cloth', {color: [.20, .19, .14]}]].forEach((m, i) => coat(B, -0.8 + i * 0.75, 1.76, m, i + 9)); });
  mug(B, [-33.6, 0.76, -36.1], ['orange', {tint: 0.6}], 70); for (let i = 0; i < 9; i++) B.at([-34.15 + (i % 5) * 0.09, 0.762, -35.85 - Math.floor(i / 5) * 0.13], i * 37 - 60, () => B.box(['linen', {}], [-0.03, 0, -0.045], [0.03, 0.002, 0.045], {cut: 0}));
  lampString(B, [-43.1, 2.95, -39.8], [-27.1, 2.95, -39.6], {n: 18, sag: 0.35, I: 0.3, size: 0.035, k: 0.3, mat: ['amber', {glow: 5}], color: AMBER});
}

function hold(B, r, P) {
  probes(B, r); frames(B, r);
  // Red from below, a cold island at the registry, a warm one over the counter.
  for (const z of [-32.6, -38.0]) strip(B, [-25.4, r.max[1] - 0.12, z], [-9.8, r.max[1] - 0.12, z], {mat: 'warm', w: 0.08, power: 16});
  B.lamp(['red', {glow: 4}], [r.min[0] + 0.1, 0.1, r.max[2] - 0.05], [-18.6, 0.14, r.max[2] - 0.02], {dir: [0, 0, -1], power: 26, cut: 0}); B.lamp(['red', {glow: 4}], [-15.4, 0.1, r.max[2] - 0.05], [r.max[0] - 0.1, 0.14, r.max[2] - 0.02], {dir: [0, 0, -1], power: 26, cut: 0});
  B.light([-21.8, 2.6, -40], [1, .55, .35], 12, 8); B.light([-10.6, 2.0, -37], CYAN, 9, 6); B.light([-17, 2.8, -33.5], [1, .4, .3], 9, 8);
  // The counter: a slab of the hull's skin on crates, glass over the best goods, a till, scales.
  const {min: a, max: b} = P.solids.find((q) => q.id === 'fence_counter');
  B.box(RUST, [a[0] + 0.05, FLOOR, a[2] + 0.05], [b[0] - 0.05, 0.92, b[2] - 0.05], {cut: 0.02, grid: 0.4}); B.box(['wood', {tint: 0.75}], [a[0], 0.92, a[2] - 0.02], [b[0], 0.985, b[2] + 0.02], {cut: 0.012, grid: 0.35}); B.box(['red', {glow: 4}], [a[0] + 0.1, 0.86, b[2] - 0.04], [b[0] - 0.1, 0.885, b[2] - 0.02], {cut: 0});
  B.box('black', [-24.2, 0.985, -39.7], [-23.6, 1.02, -39.25], {cut: 0.01}); B.box('dark', [-24.15, 1.02, -39.66], [-23.65, 1.26, -39.5], {cut: 0.02}); for (let i = 0; i < 5; i++) B.tube(['brass', {}], [-20.1 + (i % 3) * 0.07, 0.985, -39.6 + Math.floor(i / 3) * 0.08], [-20.1 + (i % 3) * 0.07, 1.0 + (i % 2) * 0.03, -39.6 + Math.floor(i / 3) * 0.08], 0.028, {n: 12});
  for (const x of [-23, -21.8, -20.6]) pendant(B, [x, 1.98, -39.45], r.max[1], {r: 0.15, shade: DARK, power: 210});
  // Behind it: a wall of small drawers with odd labels, crates of others' property.
  facing(B, [-25.0, 0, r.min[2]], 180, () => { for (let i = 0; i < 6; i++) for (let j = 0; j < 3; j++) { const x = -1.2 + j * 0.62, y = 0.1 + i * 0.42; B.box([['wood', {tint: 0.8}], RUST2, ['wall', {color: [.13, .17, .17]}]][(i * 2 + j) % 3], [x, y, 0], [x + 0.58, y + 0.38, 0.4], {cut: 0.015}); B.box('brass', [x + 0.2, y + 0.16, 0.4], [x + 0.38, y + 0.2, 0.43], {cut: 0.004}); } });
  for (const [x, z, h, m] of [[-15.8, -42.4, 0.7, ['teal', {tint: 0.9}]], [-10.4, -42.6, 0.6, ['orange', {tint: 0.6}]]]) { B.box(m, [x - 0.5, FLOOR, z - 0.4], [x + 0.5, h, z + 0.4], {cut: 0.025, grid: 0.5}); B.label('СОБСТВЕННОСТЬ\nГЕЛИОС-ГРУЗ', [x, h * 0.55, z + 0.405], [0, 0, 1], 0.8, 0.26, {fg: '#e6dcc4', bg: null, weight: 700}); }
  // The registry's corner: racks with small lights, cables on the floor, three old screens.
  facing(B, [r.max[0], 0, -40.6], 90, () => { for (const x of [-1.1, 0.0, 1.1]) { B.box('black', [x - 0.5, FLOOR, 0], [x + 0.5, 2.1, 0.55], {cut: 0.02, grid: 0.6}); for (let i = 0; i < 9; i++) { B.box(DARK, [x - 0.44, 0.24 + i * 0.2, 0.55], [x + 0.44, 0.4 + i * 0.2, 0.565], {cut: 0}); for (let k = 0; k < 4; k++) if ((i * 5 + k * 3 + Math.round(x)) % 4) B.box([['green', 'cyan', 'amber', 'red'][(i + k * 2) % 4], {glow: 3}], [x - 0.36 + k * 0.09, 0.3 + i * 0.2, 0.565], [x - 0.33 + k * 0.09, 0.325 + i * 0.2, 0.572], {cut: 0}); } } });
  B.shineAt([-9.6, 1.4, -39.6], CYAN, 2.2, {r: 0.3});
  for (let i = 0; i < 4; i++) B.sweep('rubber', [[-9.4, FLOOR + 0.02, -39.4 + i * 0.12], [-10.6 - i * 0.25, FLOOR + 0.02, -38.8], [-10.4 - i * 0.3, FLOOR + 0.02, -37.4 + i * 0.2], [-9.3, FLOOR + 0.02, -36.7]], 0.018, {n: 5, bend: 0.4});
  B.label('НЕ СПРАШИВАЙ,\nОТКУДА', [-17.4, 2.35, r.max[2] - 0.02], [0, 0, -1], 2.2, 0.62, {fg: '#ff6a55', bg: null, glow: 1.6, weight: 800}); B.shineAt([-17.4, 2.3, r.max[2] - 0.5], PINK, 2.0, {r: 0.2});
  for (const x of [-26.0, -12.2]) bottle(B, [x, FLOOR, -31.3], {r: 0.13, h: 1.25, mat: x < -20 ? RUST2 : 'teal'});
  void COLD; void cable;
}

// ---------- pictures ----------

function skull(g, w, h) {
  g.fillStyle = '#e6d5b4'; g.save(); g.translate(w / 2, h * 0.45);
  g.beginPath(); g.ellipse(0, -h * 0.05, h * 0.3, h * 0.27, 0, 0, 7); g.fill(); g.fillRect(-h * 0.17, h * 0.1, h * 0.34, h * 0.17);
  g.globalCompositeOperation = 'destination-out'; for (const k of [-1, 1]) { g.beginPath(); g.ellipse(k * h * 0.125, -h * 0.03, h * 0.075, h * 0.09, k * 0.2, 0, 7); g.fill(); } g.beginPath(); g.moveTo(0, h * 0.04); g.lineTo(-h * 0.035, h * 0.11); g.lineTo(h * 0.035, h * 0.11); g.fill(); for (let i = -1; i <= 1; i++) g.fillRect(i * h * 0.075 - h * 0.008, h * 0.17, h * 0.016, h * 0.1);
  g.globalCompositeOperation = 'source-over'; g.strokeStyle = '#e6d5b4'; g.lineWidth = h * 0.06; g.lineCap = 'round'; for (const k of [-1, 1]) { g.beginPath(); g.moveTo(-k * h * 0.42, h * 0.24); g.lineTo(k * h * 0.42, h * 0.46); g.stroke(); }
  g.restore();
}
const poster = (i) => (g, w, h) => {
  const C = [['#3b1512', '#e8b04b'], ['#10282c', '#e25b3a'], ['#2a2230', '#d9c6a0'], ['#3a2c12', '#9ad0c8']][i % 4]; g.fillStyle = C[0]; g.fillRect(0, 0, w, h); g.fillStyle = C[1];
  if (i % 2) { g.beginPath(); g.moveTo(w * 0.2, h * 0.66); g.lineTo(w * 0.8, h * 0.5); g.lineTo(w * 0.86, h * 0.58); g.lineTo(w * 0.3, h * 0.74); g.fill(); g.beginPath(); g.arc(w * 0.55, h * 0.32, w * 0.2, 0, 7); g.fill(); } else for (let k = 0; k < 5; k++) { g.beginPath(); g.moveTo(w * 0.5, h * 0.12); g.lineTo(w * (0.1 + k * 0.2), h * 0.7); g.lineTo(w * (0.16 + k * 0.2), h * 0.7); g.fill(); }
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `900 ${h * 0.11}px "Segoe UI"`; g.fillText(['ГРОМЧЕ', 'НОЧЬ', 'БЕЗ НОМЕРА', 'ДОМОЙ?'][i % 4], w / 2, h * 0.86, w * 0.9);
};
function flagArt(g, w, h) { g.fillStyle = '#5a130d'; g.fillRect(0, 0, w, h); g.fillStyle = '#1a0f0c'; g.fillRect(0, h * 0.72, w, h * 0.28); g.save(); g.translate(w * 0.24, 0); g.scale(0.52, 0.72); skull(g, w, h); g.restore(); }
