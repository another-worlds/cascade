// «Ржавая»: the hull of an old hauler lies on its belly between the rocks. Its
// skin is gone in the east: ribs stand there like those of a whale, and cloth
// is stretched between them. Red light under everything, cold screens inside:
// a market that is not on any map. The rust is paint and light, not dirt.
import {interior, doors, standard, shell, frame, windowIn, dock, bay, loader, ground, strip, pendant, bulkhead, bigSign, facing, cable, clutter, mug, bottle, boots, coat, crate, bench, sofa, helmet, washer, WARM, COLD, AMBER, RED, CYAN, FLOOR} from './common.mjs';
import {rock, cliff, scatter, heap, heater, lampString, toolWall, wireLamps} from './field.mjs';
import {wheel} from './garrison.mjs';

const RUST = ['ribs', {color: [.36, .115, .045], rough: 0.62}], RUST2 = ['wall', {color: [.27, .085, .036], rough: 0.6}], BONE = ['wall', {color: [.46, .40, .31], rough: 0.7}], DARK = 'graphite';
const byId = (list) => Object.fromEntries(list.map((s) => [s.id, s]));
const PINK = [1, .16, .22];

export function raiders(B, P) {
  const S = byId(P.spots), Q = byId(P.solids), D = byId(P.decor.filter((d) => d.kind === 'building'));
  B.steps = {den: 'wood', main_lock: 'grate', '*': 'metal'}; B.sounds = [{kind: 'rack', p: [-9.5, 1.2, -40.6]}]; B.rugs = [[-36.6, -38.2, -31.4, -33.8, 'carpet'], [-26.0, -34.2, -22.4, -31.8, 'carpet']];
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
    mast: {mat: 'warm', I: 1200, tone: WARM, pole: RUST2, beacon: false}, tables: {top: ['wood', {tint: 0.8}]}, chairs: {mat: ['blanket', {color: [.35, .06, .04]}]}, beds: {frameMat: ['wood', {tint: 0.65}], blanket: ['blanket', {color: [.24, .05, .035]}], mess: 1.2}, lockers: {mat: RUST2},
    terminals: {'*': {mat: DARK, accent: 'red'}, raiders_market: {mat: RUST2, accent: 'red', name: 'ЧЁРНЫЙ РЫНОК'}, raiders_registry: {mat: 'black', accent: 'cyan', name: 'РЕЕСТР: ВЗЛОМ'}, raiders_jobs: {mat: DARK, accent: 'amber', name: 'ДЕЛА'}},
  });

  // ----- inside the hull
  const base = {part: 'in', near: 34, grid: 0.45, floorGrid: 0.42, wall: ['wall', {color: [.33, .30, .26]}], low: [RUST2, 1.0], ceil: ['ribs', {color: [.24, .22, .20]}], floor: ['plate', {color: [.17, .155, .14], pattern: 'paint', rough: 0.42}], fill: [0.10, 0.066, 0.052]};
  interior(B, D.hull, P, {den: {...base, fill: [0.15, 0.105, 0.07], floor: ['wood', {color: [.24, .155, .095], rough: 0.5}], dress: den}, market_room: {...base, dress: hold}});
  interior(B, porch, P, {'*': {...base, pull: 0.006, grid: 0.4, dress: (b, r) => { const x = (r.min[0] + r.max[0]) / 2, z = (r.min[2] + r.max[2]) / 2; strip(b, [x - 0.5, r.max[1], z], [x + 0.5, r.max[1], z], {mat: ['red', {glow: 4}], w: 0.2, power: 60}); b.probe('in', [x, 1.2, z]); }}}, {opens: D.hull.opens});
  doors(B, P, {'*': {mat: RUST2, sun: 0}, main_lock_out: {mat: ['orange', {tint: 0.6}]}, den_door: {mat: BONE, sun: 0}});
  B.part('in');
  for (const o of D.hull.opens.filter((q) => q.as === 'window')) windowIn(B, o, {mat: DARK, bars: 2});

  ground(B, -52, -52, 58, 62, [D.hull, porch], 1.5);
  for (const w of [S.dock_1.path, S.dock_1.out]) B.ruts(w, 2.9, 0.9);
  B.ruts([[6, 34], [8, 10], [9, -14], [9, -34]], 1.9, 0.8); B.ruts([[2, 40], [14, 14], [17, -12], [16, -34]], 1.9, 0.6);
  for (const [x, z, r] of [[-4, -11.6, 3.8], [-17, -24.5, 4], [24, -39, 4.5], [31, -2, 4], [7, 40, 2.6], [-36, 8, 2.6]]) B.trodden(x, z, r, r * 0.8, 0.6);
  B.figures = {raiders_fence: 'woman', raiders_hacker: 'traveller', raiders_player: 'coat', raiders_mechanic: 'mechanic'}; B.noPeople = new Set(['raiders_guard_3']);
  B.walks = [{id: 'raiders_guard_3', a: [44, -34], b: [39, -14], n: 1, v: 0.9, figure: 'stoker', suit: true}, {a: [-32, -23], b: [-2, -24.5], n: 1, v: 1.0, figure: 'coat', suit: true}, {a: [2, -26], b: [34, -25], n: 1, v: 0.9, figure: 'docker', suit: true}];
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
  // Floods on the back's edge light the yard.
  for (const x of [-37.5, -31.2, -13.6]) { B.box(DARK, [x - 0.35, 6.4, b[2] + 0.35], [x + 0.35, 6.75, b[2] + 0.62], {cut: 0.04}); B.tube('steel', [x, 6.2, b[2] - 0.2], [x, 6.5, b[2] + 0.45], 0.05, {n: 6}); B.box(['warm', {glow: 6}], [x - 0.29, 6.43, b[2] + 0.62], [x + 0.29, 6.7, b[2] + 0.635], {cut: 0}); B.halo([x, 6.55, b[2] + 0.8], WARM, 2.0, {k: 0.5}); B.shineAt([x, 6.5, b[2] + 0.95], WARM, 620, {dir: [0, -0.55, 1], angle: 66, r: 0.15}); }
  for (const x of [-41.0, -35.0, -21.6, -10.8]) washer(B, [x, 5.98, b[2]], [0, 0, 1], {L: 1.8, out: 0.8, mat: 'warm', power: 520, tone: WARM, halo: 1.2});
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
  // A lamp at the foot of each rib throws its light up the arch: that is what the road sees of the stand.
  for (let i = 0; i < 5; i++) for (const [z, k] of [[-30.0, 1], [-46.0, -1]]) { const x = 2 + i * 7; B.box(DARK, [x - 0.24, 0, z - 0.13], [x + 0.24, 0.2, z + 0.13], {cut: 0.03}); B.box(['amber', {glow: 6}], [x - 0.18, 0.2, z - 0.08], [x + 0.18, 0.215, z + 0.08], {cut: 0}); B.halo([x, 0.3, z], [1, .34, .1], 1.1, {k: 0.45}); B.shineAt([x, 0.34, z], [1, .34, .1], k > 0 ? 190 : 130, {dir: [0, 1, -0.32 * k], angle: 52, r: 0.1}); }
  // Red floods on the rock behind: the ribs stand before it like bones.
  for (const [x, I] of [[-2, 130], [10, 170], [22, 150], [33, 110]]) { B.box(DARK, [x - 0.3, 0, -51.2], [x + 0.3, 0.5, -50.9], {cut: 0.03}); B.box(['red', {glow: 6}], [x - 0.24, 0.12, -51.22], [x + 0.24, 0.42, -51.2], {cut: 0}); B.halo([x, 0.3, -51.4], RED, 1.2, {k: 0.4}); B.shineAt([x, 0.6, -51.5], [1, .1, .045], I, {dir: [0, 0.8, -1], angle: 62, r: 0.15}); }
  // Stringers from rib to rib, some torn.
  for (const [t, n] of [[0.18, 4], [0.32, 3], [0.68, 4], [0.82, 4]]) for (let i = 0; i < n; i++) { const [z, y] = RIB(t, 7.35, 9.4); B.tube(DARK, [2 + i * 7, y, -38 + z], [9 + i * 7, y - (i === 3 ? 0.25 : 0), -38 + z], 0.09, {n: 5, grid: 2}); }
  // Cloth between the ribs under the awning's box, sagging, of three old colours.
  const C = [['cloth', {color: [.40, .13, .05]}], ['cloth', {color: [.33, .28, .20]}], ['cloth', {color: [.12, .19, .18]}], ['cloth', {color: [.42, .30, .11]}]];
  for (let i = 0; i < 4; i++) B.sheet(C[i], 10, 12, (u, v) => [2 + i * 7 + 7 * u, 5.9 - 0.62 * 4 * u * (1 - u) * (0.6 + 0.4 * Math.sin(v * 3.1)) - 0.25 * Math.sin(v * Math.PI), -43.9 + 11.9 * v], {two: true});
  for (let i = 0; i <= 4; i++) B.tube('steel', [2 + i * 7, 5.95, -43.9], [2 + i * 7, 5.95, -32.0], 0.05, {n: 6, grid: 2});
  for (let i = 0; i < 4; i++) for (const z of [-41, -35]) { const x = 5.5 + i * 7; B.box(DARK, [x - 0.7, 5.05, z - 0.12], [x + 0.7, 5.15, z + 0.12], {cut: 0.02}); B.lamp(i % 2 ? ['red', {glow: 5}] : 'warm', [x - 0.65, 5.03, z - 0.09], [x + 0.65, 5.052, z + 0.09], {power: i % 2 ? 520 : 620, cut: 0, halo: 0.8}); for (const k of [-0.6, 0.6]) B.tube('steel', [x + k, 5.15, z], [x + k, 5.6, z], 0.008, {n: 4}); }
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
  // Lamps on a wire from mast to mast: the middle of the yard is not left to the dark.
  wireLamps(B, [-18, 6.7, 4], [38, 6.7, -24], {at: [0.3, 0.5, 0.71], sag: 0.9, I: 36, tone: WARM, mat: 'warm', angle: 68, r: 0.3});
  // Plates of the lost skin stuck in the ground; stones.
  for (const [x, z, y, w, h] of [[36.6, -33.6, 34, 3.4, 2.2], [40.2, -29.4, 60, 2.6, 1.6], [-3.4, -40.6, 80, 3.0, 2.6], [46, 6, -20, 4, 2.4], [-46, -20, 100, 3.6, 2.0]]) B.at([x, -0.2, z], y, () => B.sheet(['ribs', {color: [.30, .13, .07]}], 6, 4, (u, v) => [(u - 0.5) * w, v * h * (1 - 0.25 * Math.sin(u * 5)), 0.45 * Math.sin(u * 2.6) * (0.3 + v)], {two: true}));
  scatter(B, [[-46, 2, 6, 12, 0.6], [44, 8, 5.4, 12, 0.7], [-40, 26, 8, 10, 0.6], [50, 28, 7, 10, 0.6], [-22, 52, 6, 8, 0.5], [38, -46, 5, 9, 0.5], [16, 52, 8, 8, 0.4], [-48, -26, 4, 7, 0.45]], {seed: 33});
  heap(B, 37, -40, 2.6, 1.0, {seed: 3, stones: 14}); heap(B, -47.6, -12, 2.2, 0.8, {seed: 6, stones: 12});
  for (const [x, z] of [[-4, -14], [-1.6, -11.6], [-6.4, -11.6], [-4, -9.0], [-19.4, -24.6], [7.4, 40], [44, -34], [-36, 8], [24, 6], [9, -34], [25.4, -40.4], [-32, -23], [34, -25], [0, 20], [16, -30], [28, -2]]) B.probe('out', [x, 1.2, z], 1);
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
function frames(B, r, step = 4, free = () => false) {
  for (let x = Math.ceil((r.min[0] + 0.4) / step) * step; x < r.max[0] - 0.3; x += step) for (const [z, k] of [[r.min[2], 1], [r.max[2], -1]]) { if (free(x, k)) continue; B.box(RUST2, [x - 0.09, FLOOR, Math.min(z, z + k * 0.14)], [x + 0.09, r.max[1], Math.max(z, z + k * 0.14)], {cut: 0.02, grid: 0.6}); B.obox(RUST2, [x, r.max[1] - 0.28, z + k * 0.3], [0.16, 0.14, 0.78], 0, k * 45, 0, {cut: 0.02}); }
  for (let x = Math.ceil((r.min[0] + 0.4) / step) * step; x < r.max[0] - 0.3; x += step) B.box(RUST2, [x - 0.09, r.max[1] - 0.12, r.min[2]], [x + 0.09, r.max[1], r.max[2]], {cut: 0.02, grid: 0.6});
  for (const [dz, q, m] of [[0.7, 0.05, 'dark'], [0.86, 0.03, ['orange', {tint: 0.7}]], [0.98, 0.03, 'rubber']]) B.tube(m, [r.min[0], r.max[1] - 0.2, r.min[2] + dz], [r.max[0], r.max[1] - 0.2, r.min[2] + dz], q, {n: 7, grid: 1});
}

function den(B, r, P) {
  probes(B, r); frames(B, r);
  pendant(B, [-34, 2.02, -36], r.max[1], {r: 0.38, shade: ['blanket', {color: [.40, .06, .035]}], power: 400}); B.light([-34, 1.95, -36], WARM, 13, 9); B.light([-40, 2.4, -41], [1, .5, .3], 6, 7);
  // Berths: each behind a cloth, with its own bulb, a chest under it, treasures over it.
  P.spots.filter((s) => s.kind === 'bed').forEach((s, i) => {
    const x = s.pos[0]; facing(B, [x, 0, r.min[2]], 180, () => { B.box(['wood', {tint: 0.7}], [-0.6, 1.42, 0], [0.6, 1.46, 0.3], {cut: 0.006}); clutter(B, 1.1, 1.46, 0.28, {seed: 41 + i * 3, kinds: ['tin', 'book', 'jar', 'box'], fill: 0.85}); B.lamp(i % 2 ? 'warm' : ['amber', {glow: 5}], [-0.35, 1.4, 0.2], [0.35, 1.415, 0.25], {power: 60, cut: 0}); });
    B.label('плакат' + i, [x + 0.05, 2.15, r.min[2] + 0.02], [0, 0, 1], 0.8, 1.0, {draw: poster(i), rough: 0.6});
    const cx = x + 1.7; if (i < 3) { B.sheet(['cloth', {color: [[.26, .05, .035], [.10, .13, .12], [.34, .22, .07]][i]}], 30, 7, (u, v) => [cx + 0.05 * Math.sin(u * 58), 2.55 - v * 2.3, r.min[2] + 0.1 + u * (1.1 + i * 0.35)], {two: true}); B.tube('steel', [cx, 2.55, r.min[2]], [cx, 2.55, r.min[2] + 2.3], 0.014, {n: 6}); }
    boots(B, [x + (i % 2 ? -0.7 : 0.7), FLOOR, -40.7], 170 + i * 13, 'dark');
  });
  B.box(['blanket', {color: [.24, .07, .04]}], [-36.6, FLOOR, -38.2], [-31.4, FLOOR + 0.012, -33.8], {cut: 0, grid: 0.4}); B.box(['linen', {color: [.36, .27, .15]}], [-36.3, FLOOR + 0.012, -37.9], [-31.7, FLOOR + 0.016, -37.6], {cut: 0}); B.box(['linen', {color: [.36, .27, .15]}], [-36.3, FLOOR + 0.012, -34.4], [-31.7, FLOOR + 0.016, -34.1], {cut: 0});
  den2(B, r, P);
  // A dart board, a flag over the window, jackets, cards and mugs on the table.
  B.at([-43.18, 1.75, -34.9], 90, () => { for (const [q, m] of [[0.26, 'black'], [0.21, ['linen', {}]], [0.14, ['red', {glow: 0}]], [0.07, ['linen', {}]], [0.03, ['red', {glow: 0}]]]) B.tube(m, [0, 0, 0], [0, 0, 0.03 + (0.26 - q) * 0.03], q, {n: 26}); for (const [x, y] of [[0.05, 0.08], [-0.09, 0.02], [0.02, -0.12]]) B.tube('steel', [x, y, 0.03], [x + 0.01, y + 0.02, 0.17], 0.006, {n: 5}); });
  B.label('флаг', [-39.6, 2.3, r.max[2] - 0.02], [0, 0, -1], 1.9, 1.2, {draw: flagArt, rough: 0.9}); facing(B, [-31.2, 0, r.max[2]], 0, () => { B.box(['wood', {tint: 0.7}], [-1.2, 1.72, 0], [1.2, 1.82, 0.03], {cut: 0.006}); [['cloth', {color: [.09, .08, .075]}], ['cloth', {color: [.33, .11, .05]}], ['cloth', {color: [.20, .19, .14]}]].forEach((m, i) => coat(B, -0.8 + i * 0.75, 1.76, m, i + 9)); });
  mug(B, [-33.6, 0.76, -36.1], ['orange', {tint: 0.6}], 70); for (let i = 0; i < 9; i++) B.at([-34.15 + (i % 5) * 0.09, 0.762, -35.85 - Math.floor(i / 5) * 0.13], i * 37 - 60, () => B.box(['linen', {}], [-0.03, 0, -0.045], [0.03, 0.002, 0.045], {cut: 0}));
  lampString(B, [-43.1, 2.95, -39.8], [-27.1, 2.95, -39.6], {n: 18, sag: 0.35, I: 0.62, size: 0.035, k: 0.3, mat: ['amber', {glow: 5}], color: [1, .55, .2]});
}

/** The kitchen, the sofa corner, the arms behind bars, the bag to hit. */
function den2(B, r, P) {
  const Q = byId(P.solids), k = Q.den_kitchen;
  // The kitchen: a galley of the same hauler, its hob still hot.
  { const {min: a, max: b} = k; B.box(['teal', {tint: 0.8}], [a[0], FLOOR + 0.08, a[2]], [b[0] - 0.02, 0.87, b[2]], {cut: 0.012, grid: 0.4}); B.box('dark', [a[0], FLOOR, a[2] + 0.02], [b[0] - 0.08, FLOOR + 0.08, b[2] - 0.02], {cut: 0}); B.box('steel', [a[0], 0.87, a[2] - 0.02], [b[0] + 0.02, 0.92, b[2] + 0.02], {cut: 0.01, grid: 0.35});
    for (let i = 1; i < 4; i++) B.box('black', [b[0] - 0.022, 0.14, a[2] + (b[2] - a[2]) * i / 4 - 0.004], [b[0] - 0.015, 0.84, a[2] + (b[2] - a[2]) * i / 4 + 0.004], {cut: 0});
    for (const z of [-39.5, -39.0]) { B.tube('black', [-42.88, 0.92, z], [-42.88, 0.93, z], 0.17, {n: 22}); B.tube(['heat', {glow: z < -39.2 ? 2.2 : 0.2}], [-42.88, 0.93, z], [-42.88, 0.934, z], 0.13, {n: 20}); }
    B.steam([-42.86, 1.15, -39.5], {h: 0.6, r: 0.26, n: 10, k: 0.12}); B.lathe(['steel', {rough: 0.35}], [-42.88, 0.934, -39.5], [[0.001, 0], [0.15, 0], [0.16, 0.02], [0.16, 0.2], [0.165, 0.205], [0.15, 0.21], [0.001, 0.215]], {n: 24}); B.tube('dark', [-42.88, 1.14, -39.5], [-42.88, 1.17, -39.5], 0.025, {n: 8});
    B.lathe(['dark', {rough: 0.4}], [-42.88, 0.934, -39.0], [[0.001, 0], [0.11, 0], [0.135, 0.04], [0.13, 0.045], [0.105, 0.012], [0.001, 0.01]], {n: 22}); B.obox('dark', [-42.62, 0.98, -38.95], [0.24, 0.02, 0.03], 8);
    B.box('dark', [-43.02, 0.915, -38.2], [-42.66, 0.922, -37.7], {cut: 0}); B.sweep('steel', [[-43.05, 0.92, -37.95], [-43.05, 1.2, -37.95], [-42.86, 1.22, -37.95], [-42.84, 1.12, -37.95]], 0.012, {n: 7});
    facing(B, [r.min[0], 0, -38.45], -90, () => { B.box(['wood', {tint: 0.7}], [-1.5, 1.62, 0], [1.5, 1.66, 0.28], {cut: 0.006}); clutter(B, 2.9, 1.66, 0.27, {seed: 77, kinds: ['tin', 'jar', 'jar', 'box'], fill: 0.92}); B.lamp('warm', [-1.3, 1.6, 0.16], [1.3, 1.615, 0.22], {power: 120, cut: 0}); for (let i = 0; i < 5; i++) { const x = -1.1 + i * 0.36; B.tube('steel', [x, 1.5, 0.03], [x, 1.53, 0.06], 0.006, {n: 4}); i % 2 ? B.lathe(['dark', {rough: 0.4}], [x, 1.3, 0.05], [[0.001, 0.12], [0.06, 0.12], [0.09, 0.16], [0.085, 0.165]], {n: 14, two: true}) : B.box('steel', [x - 0.012, 1.2, 0.03], [x + 0.012, 1.5, 0.045], {cut: 0}); } });
    mug(B, [-42.72, 0.92, -37.3], 'white', 20); mug(B, [-42.95, 0.92, -37.16], ['orange', {tint: 0.7}], 140); }
  // The sofa of the hauler's lounge under the flag, a drum for a table, a lamp of a shuttle's light.
  sofa(B, [-40.3, FLOOR, -31.45], 0, 2.6, {mat: ['blanket', {color: [.09, .135, .13]}]}); B.light([-40.2, 1.7, -32.6], [1, .5, .28], 6, 6);
  B.lamp(['amber', {glow: 5}], [-41.9, 1.78, -31.06], [-38.7, 1.8, -31.02], {dir: [0, 0.5, -1], power: 60, cut: 0});
  B.tube(['wood', {tint: 0.8}], [-40.5, 0.36, -33.2], [-40.5, 0.42, -33.2], 0.42, {n: 26}); B.tube(['wood', {tint: 0.6}], [-40.5, FLOOR, -33.2], [-40.5, 0.05, -33.2], 0.42, {n: 26}); B.tube('dark', [-40.5, 0.05, -33.2], [-40.5, 0.36, -33.2], 0.2, {n: 18}); mug(B, [-40.35, 0.42, -33.3], 'white', 200); B.tube('brass', [-40.62, 0.42, -33.05], [-40.62, 0.45, -33.05], 0.07, {n: 14});
  // The cabinet: rifles behind bars, a red lamp: taken by nobody without the key.
  { const {min: a, max: b} = Q.den_arms, z = (a[2] + b[2]) / 2; facing(B, [b[0], 0, z], 90, () => { const w = b[2] - a[2]; B.box('graphite', [-w / 2, FLOOR, 0], [w / 2, 0.42, 0.58], {cut: 0.015, grid: 0.5}); B.box('graphite', [-w / 2, 0.42, 0], [w / 2, 2.0, 0.05], {cut: 0, grid: 0.5}); for (const x of [-w / 2 + 0.03, w / 2 - 0.03]) B.box('graphite', [x - 0.03, 0.42, 0], [x + 0.03, 2.0, 0.58], {cut: 0.006, grid: 0.5}); B.box('graphite', [-w / 2, 1.94, 0], [w / 2, 2.0, 0.58], {cut: 0.01, grid: 0.5});
    B.lamp(['red', {glow: 4}], [-w / 2 + 0.1, 1.925, 0.3], [w / 2 - 0.1, 1.94, 0.34], {power: 46, cut: 0});
    for (let i = 0; i < 6; i++) rifle(B, [-0.78 + i * 0.31, 0.45, 0.2], i); for (let i = 0; i <= 12; i++) B.tube('steel', [-w / 2 + 0.07 + (w - 0.14) * i / 12, 0.42, 0.55], [-w / 2 + 0.07 + (w - 0.14) * i / 12, 1.94, 0.55], 0.008, {n: 5, caps: false}); B.box('brass', [-0.06, 1.1, 0.53], [0.06, 1.24, 0.6], {cut: 0.015}); }); }
  if (Q.den_bike) { const {min: a, max: b} = Q.den_bike; bike(B, [(a[0] + b[0]) / 2, 0, (a[2] + b[2]) / 2]); }
  // The bag: cloth of a parachute, tape in the middle.
  { const {min: a, max: b} = Q.den_bag, x = (a[0] + b[0]) / 2, z = (a[2] + b[2]) / 2; B.lathe(['cloth', {color: [.30, .085, .05]}], [x, 0.5, z], [[0.001, 0], [0.17, 0.01], [0.215, 0.09], [0.225, 0.4], [0.21, 1.2], [0.17, 1.34], [0.001, 1.36]], {n: 20}); B.lathe('steel', [x, 0.5, z], [[0.229, 0.52], [0.231, 0.55], [0.231, 0.72], [0.226, 0.75]], {n: 20, two: true}); for (const k of [-1, 1]) B.tube('dark', [x + k * 0.13, 1.84, z], [x, 2.3, z], 0.009, {n: 5}); B.tube('dark', [x, 2.3, z], [x, r.max[1], z], 0.012, {n: 6}); }
}
/** A two-wheeled rover on a stand, half taken apart: fat ribbed tyres, a red tank, a lamp; its tools on a cloth beside it. +x is its nose, c the floor under its middle. */
function bike(B, c) {
  const RED2 = ['orange', {color: [.42, .045, .022], rough: 0.28}];
  B.box(['cloth', {color: [.12, .13, .13]}], [c[0] - 1.35, FLOOR, c[2] - 0.75], [c[0] + 1.35, FLOOR + 0.006, c[2] + 1.05], {cut: 0, grid: 0.4});
  B.at([c[0], 0, c[2]], 0, () => {
    const tyre = (x, y, r) => {
      const prof = Array.from({length: 13}, (_, i) => { const a = -1.9 + 3.8 * i / 12; return [r - 0.11 + 0.11 * Math.cos(a), 0.12 * Math.sin(a)]; });
      B.at([x, y, 0], 0, () => { B.lathe('rubber', [0, 0, 0], prof, {n: 30, two: true}); for (let i = 0; i < 22; i++) { const a = i / 22 * 6.2832; B.at([Math.sin(a) * r, 0, Math.cos(a) * r], a * 57.2958, () => B.box('rubber', [-0.03, -0.1, -0.012], [0.03, 0.1, 0.02], {cut: 0.006})); } B.tube('graphite', [0, -0.05, 0], [0, 0.05, 0], r - 0.13, {n: 26}); B.tube('steel', [0, -0.09, 0], [0, 0.09, 0], 0.07, {n: 14}); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.2832; B.box('steel', [Math.sin(a) * 0.15 - 0.02, -0.06, Math.cos(a) * 0.15 - 0.02], [Math.sin(a) * 0.15 + 0.02, 0.06, Math.cos(a) * 0.15 + 0.02], {cut: 0.004}); } }, 90);
    };
    tyre(-0.72, 0.42, 0.36);
    // The front wheel lies on the floor beside it: the fork stands on a block.
    B.at([1.02, 0.15, 0.62], 0, () => { B.lathe('rubber', [0, 0, 0], Array.from({length: 13}, (_, i) => { const a = -1.9 + 3.8 * i / 12; return [0.25 + 0.11 * Math.cos(a), 0.12 * Math.sin(a)]; }), {n: 30, two: true}); B.tube('graphite', [0, -0.05, 0], [0, 0.05, 0], 0.23, {n: 26}); B.tube('steel', [0, -0.09, 0], [0, 0.09, 0], 0.07, {n: 14}); });
    B.box('wood', [0.58, FLOOR, -0.16], [0.9, 0.2, 0.16], {cut: 0.01}); B.box(['yellow', {tint: 0.7}], [-0.2, FLOOR, -0.18], [0.2, 0.12, 0.18], {cut: 0.02}); B.tube('steel', [0, 0.12, 0], [0, 0.36, 0], 0.05, {n: 12});
    // Frame, engine, tank, seat, bars.
    for (const z of [-0.1, 0.1]) { B.pipe('dark', [[-0.72, 0.42, z * 1.7], [-0.2, 0.36, z], [0.35, 0.42, z], [0.52, 0.86, z * 0.5]], 0.024, {n: 9, bend: 0.08}); B.pipe('dark', [[-0.72, 0.42, z * 1.7], [-0.42, 0.78, z], [0.5, 0.88, z * 0.5]], 0.02, {n: 9, bend: 0.08}); B.tube('steel', [0.52, 0.9, z * 1.1], [0.74, 0.22, z * 1.1], 0.024, {n: 10}); B.tube('orange', [-0.66, 0.5, z * 1.8], [-0.42, 0.78, z * 1.2], 0.035, {n: 10}); }
    B.box('graphite', [-0.24, 0.38, -0.15], [0.24, 0.68, 0.15], {cut: 0.04}); for (let i = 0; i < 5; i++) B.box('steel', [-0.17 + i * 0.08, 0.42, -0.17], [-0.14 + i * 0.08, 0.64, 0.17], {cut: 0.004}); B.tube('brass', [-0.02, 0.52, 0.15], [-0.02, 0.52, 0.19], 0.08, {n: 18});
    B.cushion(RED2, [0.16, 0.86, 0], [0.56, 0.24, 0.27], 0, {p: 2.6, n: 20, rows: 9}); B.tube('steel', [0.18, 0.97, 0], [0.18, 0.99, 0], 0.045, {n: 14});
    B.cushion('black', [-0.36, 0.86, 0], [0.56, 0.1, 0.24], 0, {p: 4, n: 18, rows: 6, pitch: 0}); B.box(RED2, [-0.86, 0.8, -0.11], [-0.5, 0.86, 0.11], {cut: 0.02}); B.lamp(['red', {glow: 3}], [-0.875, 0.815, -0.06], [-0.858, 0.845, 0.06], {power: 30, cut: 0});
    B.tube('steel', [0.5, 0.92, 0], [0.44, 1.08, 0], 0.022, {n: 8}); B.sweep('dark', [[0.3, 1.13, -0.36], [0.42, 1.1, -0.16], [0.44, 1.08, 0], [0.42, 1.1, 0.16], [0.3, 1.13, 0.36]], 0.015, {n: 8}); for (const z of [-0.33, 0.33]) B.tube('rubber', [0.24, 1.145, z * 1.18], [0.33, 1.122, z * 0.98], 0.022, {n: 10});
    B.tube('dark', [0.52, 0.94, 0], [0.64, 0.94, 0], 0.09, {n: 18}); B.lamp('warm', [0.641, 0.89, -0.05], [0.65, 0.99, 0.05], {dir: [1, -0.1, 0], power: 160, cut: 0.01, halo: 0.5});
    B.pipe('steel', [[0.1, 0.42, 0.18], [-0.3, 0.3, 0.2], [-0.95, 0.36, 0.2]], 0.034, {n: 10, bend: 0.1});
    // Tools in a row, a can.
    for (let i = 0; i < 6; i++) B.obox('steel', [-0.9 + i * 0.12, FLOOR + 0.014, 0.72], [0.02 + (i % 3) * 0.008, 0.012, 0.2 + (i % 2) * 0.06], 4 - i * 3, 0, 0, {cut: 0.003}); B.box(['orange', {tint: 0.6}], [-1.25, FLOOR, 0.5], [-1.0, 0.3, 0.68], {cut: 0.02}); B.tube('dark', [-1.06, 0.3, 0.6], [-1.02, 0.36, 0.6], 0.02, {n: 8});
  });
  // A shuttle's lamp on a hook over it.
  headlight(B, [c[0], 2.35, c[2] + 0.2], 3.4, 0.55);
}

/** A rifle on its butt, seen from the side; `k` changes its make. */
function rifle(B, p, k) {
  B.at(p, 0, () => { const m = k % 3 === 1 ? ['wall', {color: [.16, .14, .09]}] : 'black'; B.box(m, [-0.03, 0, -0.06], [0.03, 0.34, 0.05], {cut: 0.012}); B.box('graphite', [-0.028, 0.3, -0.05], [0.028, 0.78, 0.04], {cut: 0.01}); B.box(m, [-0.022, 0.44, 0.03], [0.022, 0.5, 0.17], {cut: 0.008}); B.box('graphite', [-0.02, 0.56, 0.03], [0.02, 0.62, 0.2 + 0.03 * (k % 2)], {cut: 0.006}); B.tube('graphite', [0, 0.78, 0], [0, 1.12 + 0.05 * (k % 3), 0], 0.014, {n: 8}); B.tube('dark', [0, 0.78, 0], [0, 0.95, 0], 0.026, {n: 8}); if (k % 2) B.tube('dark', [0, 0.5, -0.09], [0, 0.72, -0.09], 0.024, {n: 8}); });
}

function hold(B, r, P) {
  probes(B, r); frames(B, r, 4, (x, k) => k < 0 && x > -23.2 && x < -18.4); // the rack of the arms hangs there (region/arms/racks.mjs)
  const Q = byId(P.solids);
  // The lamps are the hauler's own headlights, hung over what is for sale; red from below, a cold island at the registry.
  for (const [x, z, k] of [[-19.7, -34.7, 1], [-24.7, -33.0, 0.55], [-13.6, -40.2, 0.7], [-11.2, -33.6, 0.6]]) headlight(B, [x, 2.3, z], r.max[1], k);
  for (const x of [-16.4, -14.4]) { B.box(DARK, [x - 0.2, 2.86, -37.3], [x + 0.2, 2.95, -36.9], {cut: 0.02}); B.lamp(['cold', {}], [x - 0.17, 2.84, -37.27], [x + 0.17, 2.862, -36.93], {power: 110, cut: 0, halo: 0.5}); B.tube('dark', [x, 2.95, -37.1], [x, r.max[1], -37.1], 0.012, {n: 5}); }
  B.lamp(['red', {glow: 4}], [r.min[0] + 0.1, 0.1, r.max[2] - 0.05], [-18.6, 0.14, r.max[2] - 0.02], {dir: [0, 0, -1], power: 40, cut: 0}); B.lamp(['red', {glow: 4}], [-15.4, 0.1, r.max[2] - 0.05], [r.max[0] - 0.1, 0.14, r.max[2] - 0.02], {dir: [0, 0, -1], power: 40, cut: 0});
  B.light([-21.8, 2.6, -40], [1, .55, .35], 12, 8); B.light([-10.6, 2.0, -37], CYAN, 9, 6); B.light([-19.5, 2.0, -34.5], WARM, 10, 8);
  // The counter: a slab of the hull's skin on crates, glass over the best goods, a till, scales.
  const {min: a, max: b} = Q.fence_counter;
  B.box(RUST, [a[0] + 0.05, FLOOR, a[2] + 0.05], [b[0] - 0.05, 0.92, b[2] - 0.05], {cut: 0.02, grid: 0.4}); B.box(['wood', {tint: 0.75}], [a[0], 0.92, a[2] - 0.02], [b[0], 0.985, b[2] + 0.02], {cut: 0.012, grid: 0.35}); B.box(['red', {glow: 4}], [a[0] + 0.1, 0.86, b[2] - 0.04], [b[0] - 0.1, 0.885, b[2] - 0.02], {cut: 0});
  B.box('black', [-24.2, 0.985, -39.7], [-23.6, 1.02, -39.25], {cut: 0.01}); B.box('dark', [-24.15, 1.02, -39.66], [-23.65, 1.26, -39.5], {cut: 0.02}); for (let i = 0; i < 5; i++) B.tube(['brass', {}], [-20.1 + (i % 3) * 0.07, 0.985, -39.6 + Math.floor(i / 3) * 0.08], [-20.1 + (i % 3) * 0.07, 1.0 + (i % 2) * 0.03, -39.6 + Math.floor(i / 3) * 0.08], 0.028, {n: 12});
  for (const x of [-23, -21.8, -20.6]) pendant(B, [x, 1.98, -39.45], r.max[1], {r: 0.15, shade: DARK, power: 210});
  // What hangs over it from the beam: helmets, coils, bags of others.
  B.tube('steel', [a[0], 2.72, -39.9], [b[0], 2.72, -39.9], 0.02, {n: 7}); for (const x of [a[0] + 0.1, b[0] - 0.1]) B.tube('steel', [x, 2.72, -39.9], [x, r.max[1], -39.9], 0.01, {n: 5});
  [[-24.2, 'h', 'white'], [-23.5, 'c', 'orange'], [-22.5, 'h', ['orange', {tint: 0.7}]], [-21.3, 'b', ['cloth', {color: [.16, .17, .12]}]], [-20.1, 'h', ['teal', {tint: 1.3}]], [-19.4, 'c', 'rubber']].forEach(([x, k, m], i) => { B.tube('dark', [x, 2.72, -39.9], [x, 2.6, -39.9], 0.006, {n: 4}); if (k === 'h') helmet(B, [x, 2.42, -39.9], {mat: m, yaw: i * 23 - 40}); else if (k === 'c') { for (let q = 0; q < 3; q++) B.sweep(m, Array.from({length: 21}, (_, j) => { const t = j / 20 * Math.PI * 2; return [x + Math.sin(t) * (0.13 + q * 0.012), 2.43 + Math.cos(t) * 0.17, -39.93 + q * 0.03]; }), 0.012, {n: 5}); } else B.cushion(m, [x, 2.4, -39.9], [0.3, 0.42, 0.2], 10, {p: 3, py: 2.4, n: 14, rows: 8}); });
  // Behind it: a wall of small drawers with odd labels, plates off other people's ships.
  facing(B, [-25.0, 0, r.min[2]], 180, () => { for (let i = 0; i < 6; i++) for (let j = 0; j < 3; j++) { const x = -1.2 + j * 0.62, y = 0.1 + i * 0.42; B.box([['wood', {tint: 0.8}], RUST2, ['wall', {color: [.13, .17, .17]}]][(i * 2 + j) % 3], [x, y, 0], [x + 0.58, y + 0.38, 0.4], {cut: 0.015}); B.box('brass', [x + 0.2, y + 0.16, 0.4], [x + 0.38, y + 0.2, 0.43], {cut: 0.004}); } });
  [['КС-114', '#e9dcc0', '#7a1d12', -21.0, 2.45, -4], ['ТЯГАЧ-7', '#20262a', '#d8a23a', -19.6, 2.62, 3], ['ГГ-0291', '#fff3dc', '#1f4a5c', -18.1, 2.4, -2], ['«НАДЕЖДА»', '#2a1a12', '#cfc4aa', -16.5, 2.6, 5], ['БОРТ 33', '#efe7d2', '#30372a', -20.4, 1.98, 2], ['СБ-3', '#fff', '#26323a', -18.8, 2.05, -6], ['ЛЁД-12', '#0e3440', '#9cc7d2', -17.2, 1.95, 3]].forEach(([t, fg, bg, x, y, tilt], i) => B.at([x, y, r.min[2] + 0.015], 0, () => { B.box(['steel', {tint: 0.7}], [-0.5, -0.15, 0], [0.5, 0.15, 0.012], {cut: 0.004}); B.label(t, [0, 0, 0.014], [0, 0, 1], 0.96, 0.27, {fg, bg, weight: 800}); void tilt; void i; }));
  for (const [x, z, h, m] of [[-15.8, -42.4, 0.7, ['teal', {tint: 0.9}]], [-10.4, -42.6, 0.6, ['orange', {tint: 0.6}]]]) { B.box(m, [x - 0.5, FLOOR, z - 0.4], [x + 0.5, h, z + 0.4], {cut: 0.025, grid: 0.5}); B.label('СОБСТВЕННОСТЬ\nГЕЛИОС-ГРУЗ', [x, h * 0.55, z + 0.405], [0, 0, 1], 0.8, 0.26, {fg: '#e6dcc4', bg: null, weight: 700}); }
  engine(B, Q.hold_engine, r); mapTable(B, Q.hold_map); stack(B, Q.hold_stack);
  // The corner by the entry: a sofa of a captain's cabin, a cable drum, somebody's cards.
  sofa(B, [-24.7, FLOOR, -31.45], 0, 2.4, {mat: ['blanket', {color: [.31, .07, .045]}]});
  { const {min: p, max: q} = Q.hold_drum, x = (p[0] + q[0]) / 2, z = (p[2] + q[2]) / 2; B.tube(['wood', {tint: 0.75}], [x, 0.4, z], [x, 0.46, z], 0.44, {n: 26}); B.tube(['wood', {tint: 0.6}], [x, FLOOR, z], [x, 0.09, z], 0.44, {n: 26}); B.tube('orange', [x, 0.09, z], [x, 0.4, z], 0.27, {n: 22}); mug(B, [x - 0.2, 0.46, z + 0.1], ['blanket', {color: [.3, .3, .28]}], 30); for (let i = 0; i < 4; i++) B.at([x + 0.06 + i * 0.05, 0.462 + i * 0.002, z - 0.06], i * 17, () => B.box(['linen', {}], [-0.03, 0, -0.045], [0.03, 0.002, 0.045], {cut: 0})); }
  B.box(['blanket', {color: [.20, .06, .035]}], [-26.0, FLOOR, -34.2], [-22.4, FLOOR + 0.012, -31.8], {cut: 0, grid: 0.4}); B.box(['linen', {color: [.36, .27, .15]}], [-25.8, FLOOR + 0.012, -34.0], [-22.6, FLOOR + 0.016, -33.8], {cut: 0});
  // The registry's corner: racks with small lights, cables on the floor.
  facing(B, [r.max[0], 0, -40.6], 90, () => { for (const x of [-1.1, 0.0, 1.1]) { B.box('black', [x - 0.5, FLOOR, 0], [x + 0.5, 2.1, 0.55], {cut: 0.02, grid: 0.6}); for (let i = 0; i < 9; i++) { B.box(DARK, [x - 0.44, 0.24 + i * 0.2, 0.55], [x + 0.44, 0.4 + i * 0.2, 0.565], {cut: 0}); for (let k = 0; k < 4; k++) if ((i * 5 + k * 3 + Math.round(x)) % 4) B.box([['green', 'cyan', 'amber', 'red'][(i + k * 2) % 4], {glow: 3}], [x - 0.36 + k * 0.09, 0.3 + i * 0.2, 0.565], [x - 0.33 + k * 0.09, 0.325 + i * 0.2, 0.572], {cut: 0}); } } });
  B.shineAt([-9.6, 1.4, -39.6], CYAN, 3.4, {r: 0.3}); strip(B, [-9.5, r.max[1] - 0.12, -41.8], [-9.5, r.max[1] - 0.12, -36.0], {mat: ['cyan', {glow: 3}], w: 0.05, power: 36, body: DARK});
  for (let i = 0; i < 5; i++) B.sweep('rubber', Array.from({length: 19}, (_, j) => { const t = j / 18, h = Math.sin(Math.PI * t); return [-9.36 - (0.42 + 0.17 * i) * h ** 0.8 - 0.07 * h * Math.sin(t * 11 + i * 2.1), FLOOR + 0.018, -39.5 + i * 0.1 + (2.9 - i * 0.16) * t]; }), 0.016, {n: 5});
  B.box(DARK, [-9.5, FLOOR, -36.86], [r.max[0], 0.13, -36.38], {cut: 0.015}); B.box('yellow', [-9.51, 0.05, -36.8], [-9.5, 0.09, -36.44], {cut: 0});
  B.label('НЕ СПРАШИВАЙ,\nОТКУДА', [-20.8, 2.98, r.max[2] - 0.02], [0, 0, -1], 1.9, 0.54, {fg: '#ff6a55', bg: null, glow: 1.6, weight: 800}); B.shineAt([-20.8, 2.9, r.max[2] - 0.5], PINK, 2.2, {r: 0.2});
  bottle(B, [-26.12, FLOOR, -38.72], {r: 0.13, h: 1.25, mat: RUST2}); bottle(B, [-26.1, FLOOR, -39.06], {r: 0.13, h: 1.1, mat: 'teal'});
  // A rail along the ceiling for the hoist, chains.
  B.box('yellow', [-24, r.max[1] - 0.26, -37.2], [-9.4, r.max[1] - 0.12, -37.0], {cut: 0.01, grid: 1});
  void COLD; void cable;
}
/** A lamp made of a ship's headlight, its light falling in a pool. */
function headlight(B, p, top, k = 1) {
  B.tube('dark', [p[0], p[1] + 0.16, p[2]], [p[0], top, p[2]], 0.012, {n: 5}); B.lathe(DARK, p, [[0.31, -0.1], [0.32, -0.06], [0.3, 0.02], [0.2, 0.13], [0.06, 0.18], [0.001, 0.18]], {n: 26, two: true}); B.lathe('steel', p, [[0.3, -0.115], [0.33, -0.11], [0.335, -0.075], [0.32, -0.07]], {n: 26, two: true});
  B.sheet(['warm', {glow: 5}], 22, 1, (u, v) => { const a = -u * Math.PI * 2; return [p[0] + Math.sin(a) * 0.29 * v, p[1] - 0.095, p[2] + Math.cos(a) * 0.29 * v]; });
  const m = B.mat('warm'); B.emitters.push({p: B.P([p[0], p[1] - 0.12, p[2]]), n: B.D([0, -1, 0]), u: B.D([0.22, 0, 0]), w: B.D([0, 0, 0.22]), L: m.c.map((v) => v * 230 * k)}); B.halo([p[0], p[1] - 0.2, p[2]], WARM, 0.9, {k: 0.3});
}
/** The best thing in the hold: an ion engine with its covers off, on a chain hoist over a cradle. */
function engine(B, s, r) {
  const x = (s.min[0] + s.max[0]) / 2, z = (s.min[2] + s.max[2]) / 2, y = 1.18;
  for (const k of [-0.5, 0.5]) { B.box('yellow', [x + k - 0.05, FLOOR, z - 0.55], [x + k + 0.05, 0.62, z - 0.45], {cut: 0.01}); B.box('yellow', [x + k - 0.05, FLOOR, z + 0.45], [x + k + 0.05, 0.62, z + 0.55], {cut: 0.01}); B.box('yellow', [x + k - 0.06, 0.54, z - 0.56], [x + k + 0.06, 0.66, z + 0.56], {cut: 0.012}); }
  B.tube(['steel', {tint: 0.7, rough: 0.4}], [x - 0.62, y, z], [x + 0.2, y, z], 0.4, {n: 28, grid: 0.3}); for (let i = 0; i < 7; i++) B.tube('dark', [x - 0.55 + i * 0.1, y, z], [x - 0.52 + i * 0.1, y, z], 0.445, {n: 28});
  B.at([x + 0.2, y, z], -90, () => B.lathe(['steel', {rough: 0.25, tint: 0.55}], [0, 0, 0], [[0.40, 0], [0.30, 0.1], [0.26, 0.18], [0.34, 0.42], [0.47, 0.58], [0.455, 0.585], [0.32, 0.42], [0.22, 0.18], [0.001, 0.16]], {n: 30, two: true}), 90);
  B.tube(['cyan', {glow: 2.4}], [x + 0.36, y, z], [x + 0.375, y, z], 0.2, {n: 22}); B.shineAt([x + 0.85, y, z], CYAN, 1.2, {r: 0.1});
  for (let i = 0; i < 6; i++) { const a = i * 1.047 + 0.3; B.sweep([['brass', {}], ['orange', {}], 'rubber'][i % 3], [[x - 0.6, y + Math.cos(a) * 0.3, z + Math.sin(a) * 0.3], [x - 0.76, y + Math.cos(a) * 0.36, z + Math.sin(a) * 0.36], [x - 0.5, y + Math.cos(a) * 0.5, z + Math.sin(a) * 0.5], [x + 0.1, y + Math.cos(a) * 0.48, z + Math.sin(a) * 0.48], [x + 0.24, y + Math.cos(a) * 0.36, z + Math.sin(a) * 0.36]], 0.018, {n: 6}); }
  // The hoist: chain, hook, straps.
  B.box('yellow', [x - 0.28, r.max[1] - 0.52, z - 0.16], [x + 0.12, r.max[1] - 0.26, z + 0.16], {cut: 0.03}); for (let i = 0; i < 12; i++) B.box('steel', [x - 0.1, y + 0.72 + i * 0.09, z - (i % 2 ? 0.012 : 0.028)], [x - 0.06, y + 0.8 + i * 0.09, z + (i % 2 ? 0.012 : 0.028)], {cut: 0.004}); for (const k of [-0.5, 0.16]) B.sweep('hazard', [[x + k, y, z - 0.45], [x + k, y + 0.3, z - 0.4], [x - 0.08, y + 0.72, z], [x + k, y + 0.3, z + 0.4], [x + k, y, z + 0.45]], 0.022, {n: 5, bend: 0.1});
  B.label('ПОЧТИ НОВЫЙ', [x, 0.36, z + 0.565], [0, 0, 1], 0.9, 0.2, {fg: '#1c1a16', bg: '#d8b04a', weight: 800}); B.box('hazard', [s.min[0] - 0.25, FLOOR, s.min[2] - 0.2], [s.max[0] + 0.25, FLOOR + 0.004, s.min[2] - 0.12], {cut: 0}); B.box('hazard', [s.min[0] - 0.25, FLOOR, s.max[2] + 0.12], [s.max[0] + 0.25, FLOOR + 0.004, s.max[2] + 0.2], {cut: 0});
}
/** A table with the district under glass: lit relief, pins of the patrols. */
function mapTable(B, s) {
  const {min: a, max: b} = s, h = b[1]; B.box(DARK, [a[0] + 0.1, FLOOR, a[2] + 0.1], [b[0] - 0.1, h - 0.1, b[2] - 0.1], {cut: 0.02, grid: 0.4}); B.box(RUST2, [a[0], h - 0.12, a[2]], [b[0], h, b[2]], {cut: 0.02, grid: 0.4});
  B.sheet(['wall', {color: [.055, .16, .18], glow: 0.35, rough: 0.6}], 26, 16, (u, v) => { const x = a[0] + 0.08 + (b[0] - a[0] - 0.16) * u, z = b[2] - 0.08 - (b[2] - a[2] - 0.16) * v, e = Math.min(1, 8 * Math.min(u, 1 - u, v, 1 - v)); return [x, h + 0.008 + e * (0.05 + 0.04 * Math.sin(x * 9 + z * 5) + 0.035 * Math.sin(z * 13 - x * 4) - 0.05 * Math.exp(-(((u - 0.6) / 0.14) ** 2) - (((v - 0.45) / 0.2) ** 2))), z]; }, {flat: true});
  for (const [u, v, m] of [[0.2, 0.3, 'red'], [0.35, 0.7, 'amber'], [0.62, 0.45, 'cyan'], [0.8, 0.75, 'red'], [0.85, 0.25, 'amber']]) { const x = a[0] + (b[0] - a[0]) * u, z = b[2] - (b[2] - a[2]) * v; B.tube('steel', [x, h, z], [x, h + 0.19, z], 0.004, {n: 4}); B.ball([m, {glow: 4}], [x, h + 0.2, z], 0.016, {n: 8, rows: 5}); }
  B.shineAt([(a[0] + b[0]) / 2, h + 0.3, (a[2] + b[2]) / 2], CYAN, 0.8, {r: 0.4}); B.label('ПАТРУЛИ · СМЕНА 04:00', [(a[0] + b[0]) / 2, h - 0.06, b[2] + 0.003], [0, 0, 1], 1.3, 0.09, {fg: '#e9c9a0', bg: null, weight: 700});
}
/** Other people's freight under a net, to the ceiling's height. */
function stack(B, s) {
  const {min: a, max: b} = s, L = b[0] - a[0], T = [['teal', {tint: 0.9}], ['orange', {tint: 0.6}], RUST2, ['wall', {color: [.17, .17, .13]}], ['yellow', {tint: 0.6}]];
  for (let j = 0; j < 3; j++) for (let i = 0; i < 3 - (j === 2 ? 1 : 0); i++) { const w = L / 3, x0 = a[0] + i * w + (j === 2 ? w * 0.4 : 0) + 0.03, y0 = FLOOR + j * 0.68, d = 0.06 * ((i * 7 + j * 5) % 3); B.box(T[(i * 2 + j * 3) % 5], [x0, y0, a[2] + d], [x0 + w - 0.06, y0 + 0.65, b[2] - 0.05], {cut: 0.025, grid: 0.5}); B.box('dark', [x0 + 0.1, y0 + 0.26, a[2] + d - 0.02], [x0 + w - 0.16, y0 + 0.32, a[2] + d], {cut: 0.004}); if ((i + j) % 2) B.label(['ГЕЛИОС\nЭКСПРЕСС', 'НЕ\nВСКРЫВАТЬ', 'ОБРАЗЦЫ', 'СКЛАД 9'][(i + j * 2) % 4], [x0 + w / 2 - 0.03, y0 + 0.47, a[2] + d - 0.004], [0, 0, -1], 0.7, 0.22, {fg: '#efe4cd', bg: null, weight: 800}); }
  // The end that one sees from the door: ribs and a handle on every crate, a stencil on two, the net goes round it.
  for (let j = 0; j < 3; j++) {
    const x = a[0] + (j === 2 ? L / 3 * 0.4 : 0) + 0.03, y = FLOOR + j * 0.68, z0 = a[2] + 0.06 * ((j * 5) % 3), z1 = b[2] - 0.05, c = (z0 + z1) / 2;
    for (const z of [z0 + 0.1, c - 0.36, c + 0.36, z1 - 0.1]) B.box(T[(j * 3) % 5], [x - 0.03, y + 0.04, z - 0.035], [x + 0.01, y + 0.61, z + 0.035], {cut: 0.008, grid: 0.4});
    B.box('dark', [x - 0.012, y + 0.36, c - 0.2], [x + 0.01, y + 0.52, c + 0.2], {cut: 0.006}); B.tube('steel', [x - 0.045, y + 0.44, c - 0.16], [x - 0.045, y + 0.44, c + 0.16], 0.012, {n: 7});
    if (j < 2) B.label(['ГРУЗ 71', 'НЕ БРОСАТЬ'][j], [x - 0.004, y + 0.2, c], [-1, 0, 0], 0.62, 0.17, {fg: '#efe4cd', bg: null, weight: 800});
  }
  const D = b[2] - a[2], NET = ['cloth', {color: [.38, .32, .20]}];
  for (let i = 0; i <= 6; i++) { const z = a[2] + D * i / 6; B.sweep(NET, [[a[0] - 0.06, FLOOR + 0.02, z], [a[0] - 0.05, 1.0, z + 0.03], [a[0] - 0.03, 1.42, z], [a[0] + L / 3 * 0.3, 2.08, z], [a[0] + L * 0.5, 2.11, z]], 0.009, {n: 4, bend: 0.1}); }
  for (let i = 0; i < 5; i++) { const y = 0.12 + i * 0.32; B.sweep(NET, [[a[0] - 0.05, y, a[2] - 0.02], [a[0] - 0.06, y - 0.04, a[2] + D * 0.5], [a[0] - 0.05, y, b[2] - 0.05]], 0.009, {n: 4, bend: 0.4}); }
  // The net: two sets of cords over the front.
  for (let i = 0; i <= 11; i++) { const x = a[0] + L * i / 11; B.sweep(['cloth', {color: [.38, .32, .20]}], [[x, FLOOR + 0.02, a[2] - 0.05], [x + 0.03, 1.0, a[2] - 0.035], [x, 2.06, a[2] - 0.02], [x, 2.12, a[2] + 0.3], [x, 2.1, b[2] - 0.1]], 0.009, {n: 4, bend: 0.1}); } for (let i = 0; i < 7; i++) { const y = 0.12 + i * 0.32; B.sweep(['cloth', {color: [.38, .32, .20]}], [[a[0] - 0.02, y, a[2] - 0.04], [a[0] + L * 0.5, y - 0.04, a[2] - 0.05], [b[0], y, a[2] - 0.04]], 0.009, {n: 4, bend: 0.4}); }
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
