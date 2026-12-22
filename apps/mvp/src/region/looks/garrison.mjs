// «Кордон «Поворот»»: walls of cages filled with the moon's own stones, a
// gate with a name that reads from the road, and over all a tower with a dish
// and a searchlight: the only straight line on the horizon. Inside clean and
// strict: a grey-green shell, white lamps where people work, warm ones where
// they eat and sleep.
import {interior, doors, standard, shell, frame, windowIn, gabions, sandbags, dock, bay, pad, loader, ground, strip, pendant, bulkhead, washer, bigSign, rail, cable, clutter, rack, mug, plant, coat, boots, bottle, facing, crate, GOODS, WARM, COLD, AMBER, RED, FLOOR} from './common.mjs';

const ARMY = ['ribs', {color: [.150, .175, .150]}], ARMY2 = ['wall', {color: [.115, .135, .118]}], TRIM = 'graphite', SAND = ['sand', {color: [.36, .325, .26]}];

export function garrison(B, P) {
  const S = Object.fromEntries(P.spots.map((s) => [s.id, s])), Q = Object.fromEntries(P.solids.map((s) => [s.id, s]));
  const D = P.decor.find((d) => d.id === 'barracks'), porch = P.decor.find((d) => d.id === 'main_lock_porch');
  B.steps = {bunks: 'wood', mess: 'stone', main_lock: 'grate', '*': 'concrete'};
  B.haze = [0.10, 0.10, 0.095, 0.004]; B.low = [0.085, 0.082, 0.075]; B.sky = [0.03, 0.032, 0.04];

  // ----- the walls and the gate
  B.part('far', {sun: 1, cast: true, far: true, grid: 1.6});
  for (const id of ['wall_s1', 'wall_s2', 'wall_n', 'wall_w', 'wall_e']) gabions(B, Q[id].min, Q[id].max, {cage: 1.1, cap: ['concrete', {tint: 1.05}], seed: id.length * 7});
  wire(B);
  // Lamps under the walls' edge: the stones are seen from the road and from the yard.
  for (const x of [-42, -34, -26, -18, 18, 26, 34, 42]) washer(B, [x, 4.2, 47.95], [0, 0, 1], {power: 260});
  for (const z of [-20, 0, 20]) washer(B, [46.9, 4.2, z], [-1, 0, 0], {power: 150, halo: 0.8});
  gate(B, Q);
  tower(B, P, Q);

  // ----- the barracks
  B.part('far');
  shell(B, D, {wall: ARMY, low: ['concrete', 1.15], roof: 'concrete', grid: 1.0, roofGrid: 2.5});
  barracks(B, D);
  shell(B, porch, {wall: SAND, low: ['concrete', 0.5], roof: 'concrete', skip: 'z', grid: 0.6});
  B.box(TRIM, [porch.min[0] - 0.1, porch.max[1], porch.min[2] - 0.05], [porch.max[0] + 0.1, porch.max[1] + 0.12, porch.max[2] + 0.35], {cut: 0.03, grid: 1});
  facing(B, [(porch.min[0] + porch.max[0]) / 2, porch.max[1] + 0.55, porch.max[2] + 0.2], 180, () => bigSign(B, 'ДЕЖУРНАЯ ЧАСТЬ', 3.2, 0.42, {glow: 1.1, accent: 'cyan', far: false}));
  for (const k of [-1, 1]) facing(B, [(porch.min[0] + porch.max[0]) / 2 + k * 1.28, 2.2, porch.max[2]], 180, () => bulkhead(B, {mat: 'cold', power: 420, halo: 1.0}));
  shed(B, P);

  // ----- the yard
  B.part('yard', {sun: 1, cast: true, near: 500, grid: 1.2});
  dock(B, S.dock_1, '1'); loader(B, S.loader_1, Q.loader_1_post);
  pad(B, P.pads[0]);
  [1, 2, 3].forEach((i) => bay(B, S[`park_${i}`], i, {w: 5.4, l: 9}));
  yard(B, P, S);
  const rooms = P.rooms;
  standard(B, P, {
    at: (p) => (rooms.some((r) => p[0] > r.min[0] && p[0] < r.max[0] && p[2] > r.min[2] && p[2] < r.max[2]) ? {name: 'in', near: 32, grid: 0.4} : {name: 'yard'}),
    mast: {mat: 'cold', I: 1400}, tables: {top: ['pale', {rough: 0.4}]}, chairs: {mat: ['orange', {tint: 0.75}]}, beds: {frameMat: 'graphite', blanket: ['blanket', {color: [.10, .12, .085]}], mess: 0.1}, lockers: {mat: ['wall', {color: [.14, .165, .14]}]},
    terminals: {'*': {mat: 'graphite'}, garrison_vend: {mat: ['orange', {tint: 0.7}], name: 'СНАРЯЖЕНИЕ'}, garrison_law: {mat: ARMY2, name: 'ШТРАФЫ'}, garrison_jobs: {mat: 'graphite', name: 'НАРЯДЫ'}},
  });

  // ----- the rooms
  const base = {part: 'in', fill: [0.13, 0.142, 0.15], near: 32, grid: 0.5, floorGrid: 0.45, wall: ['pale', {color: [.52, .53, .49]}], low: [ARMY2, 1.1], ceil: ['pale', {rough: 0.9}], floor: ['plate', {color: [.22, .222, .215], pattern: 'paint', rough: 0.4}]};
  interior(B, D, P, {
    '*': base,
    duty: {dress: duty}, armoury: {...base, wall: ['wall', {color: [.24, .25, .24]}], dress: armoury},
    corridor: {...base, dress: corridor}, mess: {...base, fill: [0.16, 0.13, 0.095], wall: ['pale', {color: [.60, .54, .44]}], low: [['teal', {tint: 1.5}], 1.1], floor: ['stone', {color: [.33, .29, .24], rough: 0.36}], dress: mess},
    cell: {...base, wall: 'concrete', low: null, floor: 'concrete', dress: cell}, bunks: {...base, fill: [0.13, 0.105, 0.078], wall: ['pale', {color: [.56, .51, .43]}], floor: ['wood', {color: [.27, .19, .12], rough: 0.5}], dress: bunks}, stores: {...base, wall: 'concrete', floor: 'concrete', dress: stores},
  });
  interior(B, porch, P, {'*': {...base, grid: 0.4, low: ['hazard', 0.16], rail: null, dress: (b, r) => { strip(b, [r.min[0] + 0.5, r.max[1], (r.min[2] + r.max[2]) / 2], [r.max[0] - 0.5, r.max[1], (r.min[2] + r.max[2]) / 2], {mat: 'cold', w: 0.3, power: 26}); for (const x of [r.min[0] + 0.02, r.max[0] - 0.02]) b.box('steel', [x - 0.03, 1.0, r.min[2] + 0.3], [x + 0.03, 1.06, r.max[2] - 0.3], {cut: 0.01}); b.probe('in', [(r.min[0] + r.max[0]) / 2, 1.2, (r.min[2] + r.max[2]) / 2]); }}}, {opens: D.opens});
  doors(B, P, {'*': {mat: ARMY2, sun: 0}, main_lock_out: {mat: ['orange', {tint: 0.75}], sun: 1}, main_lock_in: {mat: ['orange', {tint: 0.75}], sun: 0}, cell_door: {style: 'cell'}, armoury_door: {mat: ['wall', {color: [.30, .06, .04]}]}});
  B.part('in');
  for (const o of D.opens.filter((q) => q.as === 'window')) windowIn(B, o, {mat: TRIM, bars: Math.max(1, Math.round(Math.max(o.max[0] - o.min[0], o.max[2] - o.min[2]) / 2) - 1)});

  ground(B, -60, -56, 60, 76, [D, porch, {min: [24, 0, -51], max: [47, 0, -26]}, {min: [-37, 0, -9], max: [-15, 0, 21]}], 1.5);
  for (const w of [S.dock_1.path, S.dock_1.out]) B.ruts(w, 2.9, 0.9);
  for (const [x, z, r] of [[-2, -17.5, 4], [-5.9, 50.4, 2.2], [5.9, 44, 2.2], [20, 26, 5], [-35, 41, 3], [32, -23, 6]]) B.trodden(x, z, r, r, 0.6);
  // Two on their rounds, one between the rooms.
  B.walks = [{a: [22, 28], b: [-10, 30], n: 1, v: 1.1, figure: 'stoker', suit: true}, {a: [-39, -36.8], b: [14, -36.8], n: 1, v: 1.2, figure: 'mechanic'}];
  B.noPeople = new Set(['guard_yard']);
  B.figures = {duty_officer: 'clerk', armourer: 'mechanic', garrison_eater: 'docker', garrison_rest: 'woman', garrison_mechanic: 'mechanic'};
  B.nav = [[-40, 19.6, 40, 0, 0], [-47.4, 5, 47.4, 0, 0.3], [47.4, 5, 47.4, 0, 0.6], [47.4, 5, -51.4, 0, 0.1], [-47.4, 5, -51.4, 0, 0.8]];
}

/** Three wires on slanted posts along the top of the walls. */
function wire(B) {
  const R = [[[-47.4, 47.4], [-9.4, 47.4]], [[9.4, 47.4], [47.4, 47.4]], [[47.4, 47.4], [47.4, -51.4]], [[47.4, -51.4], [-47.4, -51.4]], [[-47.4, -51.4], [-47.4, 47.4]]];
  for (const [a, b] of R) {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.round(L / 6), d = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], o = [-d[1], d[0]];
    for (let i = 0; i <= n; i++) { const x = a[0] + d[0] * L * i / n, z = a[1] + d[1] * L * i / n; B.tube(TRIM, [x, 4.45, z], [x - o[0] * 0.25, 5.3, z - o[1] * 0.25], 0.028, {n: 5, caps: false, grid: 9}); }
    for (const h of [0.35, 0.7, 1]) B.tube('steel', [a[0] - o[0] * 0.25 * h, 4.45 + 0.85 * h, a[1] - o[1] * 0.25 * h], [b[0] - o[0] * 0.25 * h, 4.45 + 0.85 * h, b[1] - o[1] * 0.25 * h], 0.011, {n: 4, caps: false, grid: 30});
  }
}

function gate(B, Q) {
  for (const id of ['gate_post_l', 'gate_post_r']) {
    const {min: a, max: b} = Q[id], k = a[0] < 0 ? 1 : -1, x = k > 0 ? b[0] : a[0];
    B.box(ARMY, a, b, {cut: 0.05, grid: 1.2}); B.box('concrete', [a[0] - 0.15, 0, a[2] - 0.15], [b[0] + 0.15 - (k > 0 ? 0.15 : 0), 0.7, b[2] + 0.15], {cut: 0.05});
    B.box('hazard', [x - 0.004, 0.75, a[2] + 0.05], [x + k * 0.012, 2.1, b[2] - 0.05], {cut: 0});
    B.box('hazard', [a[0] + 0.05, 0.75, b[2] - 0.004], [b[0] - 0.05, 2.1, b[2] + 0.012], {cut: 0});
    B.box('amber', [a[0] + 0.2, 6.4, b[2] - 0.5], [b[0] - 0.2, 6.55, b[2] - 0.2], {cut: 0.02});
  }
  const {min: a, max: b} = Q.gate_beam;
  B.box(ARMY, a, b, {cut: 0.05, grid: 1.6});
  for (let i = 0; i < 9; i++) B.box(TRIM, [a[0] + 0.4 + i * 2.02, a[1] - 0.12, a[2] + 0.1], [a[0] + 0.62 + i * 2.02, a[1], b[2] - 0.1], {cut: 0.02});
  facing(B, [0, 6.93, b[2] + 0.13], 180, () => bigSign(B, 'КОРДОН', 7.2, 0.95, {glow: 1.8, fg: '#fff1d6', accent: 'amber', sub: null}));
  // Lamps under the beam: the way in is the brightest place of the wall.
  for (const x of [-5, 0, 5]) { B.box(TRIM, [x - 0.5, 6.3, 46.9], [x + 0.5, 6.4, 47.5], {cut: 0.02}); B.lamp('cold', [x - 0.42, 6.28, 46.98], [x + 0.42, 6.302, 47.42], {power: 190, cut: 0}); B.halo([x, 6.2, 47.2], COLD, 1.6, {k: 0.45}); }
  // Two leaves that stand slid aside behind the wall, their rail on the ground.
  for (const k of [-1, 1]) {
    B.box(ARMY2, [k * 8.4, 0.18, 46.35], [k * 15.6, 4.2, 46.62], {cut: 0.03, grid: 1.6}); for (let i = 0; i < 4; i++) B.box(TRIM, [k * (8.8 + i * 1.95) - 0.08, 0.2, 46.3], [k * (8.8 + i * 1.95) + 0.08, 4.18, 46.36], {cut: 0.01, grid: 9});
    B.box('hazard', [k * 8.4, 0.3, 46.28], [k * 9.0, 4.1, 46.34], {cut: 0});
  }
  B.box('steel', [-15.6, 0, 46.45], [15.6, 0.04, 46.55], {cut: 0, grid: 3});
  // A booth's arm across half of the road, raised.
  for (const k of [-1, 1]) { B.box('yellow', [k * 6.5 - 0.2, 0, 52.2], [k * 6.5 + 0.2, 1.1, 52.6], {cut: 0.04}); B.at([k * 6.5, 1.0, 52.4], 0, () => { B.box('white', [0, -0.05, -0.04], [-k * 5.2, 0.05, 0.04], {cut: 0.01, grid: 9}); for (let i = 0; i < 5; i++) B.box('red', [-k * (0.5 + i), -0.052, -0.042], [-k * (1.0 + i), 0.052, 0.042], {cut: 0}); }, 0, -k * 68); }
  for (let i = 1; i <= 4; i++) { const {min: m, max: n} = Q[`block_${i}`]; B.box('concrete', m, [n[0], 0.45, n[2]], {cut: 0.05}); B.box('concrete', [m[0] + 0.02, 0.44, m[2] + 0.22], [n[0] - 0.02, 1, n[2] - 0.22], {cut: 0.06}); B.box('hazard', [m[0] + 0.1, 0.55, m[2] + 0.2], [n[0] - 0.1, 0.85, m[2] + 0.23], {cut: 0}); B.box('hazard', [m[0] + 0.1, 0.55, n[2] - 0.23], [n[0] - 0.1, 0.85, n[2] - 0.2], {cut: 0}); }
  // Posts with small lamps along the road to the gate.
  for (const x of [-7.4, 7.4]) for (const z of [56, 62, 68, 74, 80]) { B.tube('yellow', [x, 0, z], [x, 0.85, z], 0.06, {n: 8}); B.box('amber', [x - 0.05, 0.85, z - 0.05], [x + 0.05, 0.93, z + 0.05], {cut: 0.01}); B.halo([x, 0.95, z], AMBER, 0.7, {k: 0.4}); B.shineAt([x, 1.05, z], AMBER, 0.5, {r: 0.04}); }
}

function tower(B, P, Q) {
  const X = -40, Z = 40, legs = [[-43, 37], [-37, 37], [-37, 43], [-43, 43]];
  for (const [x, z] of legs) { B.box(ARMY2, [x - 0.16, 0.3, z - 0.16], [x + 0.16, 12, z + 0.16], {cut: 0.03, grid: 3}); B.box('concrete', [x - 0.5, 0, z - 0.5], [x + 0.5, 0.45, z + 0.5], {cut: 0.05}); }
  for (let i = 0; i < 4; i++) {
    const a = legs[i], b = legs[(i + 1) % 4];
    for (const y of [3, 6]) B.tube(TRIM, [a[0], y, a[1]], [b[0], y, b[1]], 0.07, {n: 7, caps: false, grid: 9});
    for (const y of [0.4, 3, 6]) { const y1 = y === 6 ? 8.9 : y + 2.9; B.tube(TRIM, [a[0], y, a[1]], [b[0], y1, b[1]], 0.045, {n: 6, caps: false, grid: 9}); B.tube(TRIM, [b[0], y, b[1]], [a[0], y1, a[1]], 0.045, {n: 6, caps: false, grid: 9}); }
  }
  B.box('grate', [-44, 9.24, 36], [-36, 9.3, 44], {cut: 0, grid: 1.2}); B.box(TRIM, [-44.05, 9.0, 35.95], [-35.95, 9.24, 36.2], {cut: 0.02}); B.box(TRIM, [-44.05, 9.0, 43.8], [-35.95, 9.24, 44.05], {cut: 0.02}); B.box(TRIM, [-44.05, 9.0, 36.2], [-43.8, 9.24, 43.8], {cut: 0.02}); B.box(TRIM, [-36.2, 9.0, 36.2], [-35.95, 9.24, 43.8], {cut: 0.02});
  // The parapet: armour plates with a slit, sand on the inside.
  for (const id of ['n', 's', 'w', 'e']) { const {min: a, max: b} = Q[`tower_rail_${id}`]; B.box(ARMY, a, b, {cut: 0.02, grid: 1.2}); B.box(TRIM, [a[0] - 0.03, b[1], a[2] - 0.03], [b[0] + 0.03, b[1] + 0.06, b[2] + 0.03], {cut: 0.015}); }
  B.box(['orange', {tint: 0.8}], [-44.02, 9.55, 44.0], [-35.98, 9.75, 44.02], {cut: 0}); B.box(['orange', {tint: 0.8}], [-44.02, 9.55, 35.98], [-35.98, 9.75, 36.0], {cut: 0});
  B.label('КП-1', [-40, 10.05, 44.012], [0, 0, 1], 1.6, 0.5, {fg: '#e6dcc4', bg: null, weight: 800});
  // The roof, its lamps, the dish that is seen from the road.
  B.box(ARMY2, [-44.4, 12.05, 35.6], [-35.6, 12.3, 44.4], {cut: 0.06, grid: 2});
  for (const [x, z] of [[-42, 38], [-38, 42]]) { B.lamp('warm', [x - 0.5, 12.0, z - 0.08], [x + 0.5, 12.045, z + 0.08], {power: 50, cut: 0}); }
  B.tube(TRIM, [X - 1.4, 12.3, Z], [X - 1.4, 13.6, Z], 0.16, {n: 10, grid: 9});
  // It turns: the post listens to the whole district.
  const was = B.cur; B.part('radar', {sun: 1, cast: true, far: true, grid: 1.2, spin: {c: [X - 1.4, 14.3, Z], axis: 'y', v: 0.3}});
  B.at([X - 1.4, 14.3, Z], -150, () => {
    B.sheet('white', 28, 7, (u, v) => { const a = u * Math.PI * 2, r = 1.75 * (1 - v); return [Math.sin(a) * r, Math.cos(a) * r, 0.42 * (1 - v) * (1 - v) * -1]; }, {two: true});
    B.tube(TRIM, [0, 0, 0], [0, 0, 0.5], 0.14, {n: 10});
    for (let i = 0; i < 3; i++) { const a = i * 2.094; B.tube(TRIM, [Math.sin(a) * 1.55, Math.cos(a) * 1.55, -0.34], [0, 0, -1.35], 0.022, {n: 5, caps: false, grid: 9}); }
    B.box('red', [-0.08, -0.08, -1.48], [0.08, 0.08, -1.32], {cut: 0.02});
  }, 24);
  B.part(was.name);
  B.tube('white', [X + 2.4, 12.3, Z - 1.5], [X + 2.4, 19.5, Z - 1.5], 0.07, {r2: 0.025, n: 8, grid: 9}); for (const y of [14.5, 16.2, 17.8]) { B.tube(TRIM, [X + 1.8, y, Z - 1.5], [X + 3.0, y, Z - 1.5], 0.018, {n: 5}); B.tube(TRIM, [X + 2.4, y + 0.25, Z - 2.0], [X + 2.4, y + 0.25, Z - 1.0], 0.018, {n: 5}); }
  B.nav = []; B.halo([X + 2.4, 19.6, Z - 1.5], RED, 2.2, {k: 0.8});
  for (const [x, z] of [[X + 2.4 - 0.03, Z - 1.5 - 0.03]]) B.box('red', [x, 19.5, z], [x + 0.06, 19.62, z + 0.06], {cut: 0});
  // The ladder in its cage.
  const L = P.spots.find((s) => s.kind === 'ladder');
  for (const k of [-0.24, 0.24]) B.tube('yellow', [L.pos[0] - 0.12, 0, L.pos[2] + k], [L.pos[0] - 0.12, 10.5, L.pos[2] + k], 0.025, {n: 6, grid: 9});
  for (let y = 0.3; y < 9.4; y += 0.3) B.tube('yellow', [L.pos[0] - 0.12, y, L.pos[2] - 0.24], [L.pos[0] - 0.12, y, L.pos[2] + 0.24], 0.014, {n: 5, caps: false});
  for (let y = 2.6; y < 10; y += 1.2) B.sheet('yellow', 10, 1, (u, v) => { const a = (u - 0.5) * Math.PI; return [L.pos[0] - 0.12 + Math.cos(a) * 0.62, y + v * 0.05, L.pos[2] + Math.sin(a) * 0.4]; }, {two: true});
  // The searchlight: a drum on a fork, its light on the road before the gate.
  const s = P.decor.find((d) => d.kind === 'searchlight');
  B.at([s.pos[0], s.pos[1], s.pos[2] + 6.2], 200, () => {
    B.tube(TRIM, [0, -0.2, 0], [0, 0.2, 0], 0.05, {n: 8});
    B.at([0, 0.5, 0], 0, () => { B.tube(ARMY2, [0, 0, 0.3], [0, 0, -0.35], 0.34, {n: 20, r2: 0.38}); B.tube('cold', [0, 0, -0.355], [0, 0, -0.365], 0.33, {n: 20}); B.halo([0, 0, -0.5], COLD, 3.4, {k: 0.9}); }, -14);
  });
  B.shineAt([-37.4, 11.0, 44.6], COLD, 2600, {dir: [0.62, -0.28, 0.6], angle: 13, r: 0.3});
}

function barracks(B, D) {
  const [x0, , z0] = D.min, [x1, y1, z1] = D.max;
  B.box(TRIM, [x0 - 0.15, y1, z0 - 0.15], [x1 + 0.15, y1 + 0.45, z0 + 0.25], {cut: 0.04, grid: 4}); B.box(TRIM, [x0 - 0.15, y1, z1 - 0.25], [x1 + 0.15, y1 + 0.45, z1 + 0.15], {cut: 0.04, grid: 4});
  B.box(TRIM, [x0 - 0.15, y1, z0 + 0.25], [x0 + 0.25, y1 + 0.45, z1 - 0.25], {cut: 0.04, grid: 4}); B.box(TRIM, [x1 - 0.25, y1, z0 + 0.25], [x1 + 0.15, y1 + 0.45, z1 - 0.25], {cut: 0.04, grid: 4});
  // Buttresses, an orange line, lamps on the face to the yard.
  for (let x = x0; x <= x1 + 0.1; x += 8) for (const z of [z1, z0]) { const k = z === z1 ? 1 : -1; if (k > 0 && Math.abs(x + 4) < 0.1) continue; B.box('concrete', [x - 0.35, 0, k > 0 ? z - 0.05 : z - 0.5], [x + 0.35, 3.6, k > 0 ? z + 0.5 : z + 0.05], {cut: 0.08, grid: 1.2}); }
  for (const z of [x0]) for (let q = z1 - 6; q > z0; q -= 6) B.box('concrete', [z - 0.45, 0, q - 0.35], [z + 0.05, 3.6, q + 0.35], {cut: 0.08, grid: 1.2});
  B.box(['orange', {tint: 0.8}], [x0 + 0.1, 4.45, z1 - 0.002], [x1 - 0.1, 4.62, z1 + 0.012], {cut: 0, grid: 3});
  for (const x of [-40, -32, -16.5, -5.6, 8, 16]) facing(B, [x, 3.4, z1], 180, () => bulkhead(B, {mat: x === -5.6 ? 'cold' : 'warm', power: 900, halo: 1.3}));
  B.label('КАЗАРМА', [-38, 4.0, z1 + 0.01], [0, 0, 1], 3.0, 0.5, {fg: '#d9cfb8', bg: null, weight: 800, far: false}); B.label('СКЛАД', [12.5, 2.4, z1 + 0.01], [0, 0, 1], 2.4, 0.5, {fg: '#d9cfb8', bg: null, weight: 800});
  // The windows' shutters, hooked open.
  for (const o of D.opens.filter((q) => q.as === 'window' && q.max[2] > z1 - 0.1)) for (const k of [-1, 1]) { const x = k < 0 ? o.min[0] - 0.1 : o.max[0] + 0.1; B.box(ARMY2, [Math.min(x, x + k * 1.1), o.min[1] - 0.05, z1], [Math.max(x, x + k * 1.1), o.max[1] + 0.05, z1 + 0.06], {cut: 0.015}); for (const y of [0.25, 0.5, 0.75]) { const h = o.min[1] + (o.max[1] - o.min[1]) * y; B.box(TRIM, [Math.min(x, x + k * 1.1) + 0.08, h - 0.02, z1 + 0.06], [Math.max(x, x + k * 1.1) - 0.08, h + 0.02, z1 + 0.075], {cut: 0}); } }
  // On the roof: air machines, a tank, panels turned to the sun, a small dish.
  for (const [x, z] of [[-34, -34], [-30, -34], [8, -30]]) { B.box('white', [x - 1.2, y1 + 0.2, z - 0.8], [x + 1.2, y1 + 1.35, z + 0.8], {cut: 0.06}); B.lathe(TRIM, [x, y1 + 1.35, z], [[0.6, 0], [0.6, 0.1], [0.54, 0.1], [0.52, 0.02], [0.001, 0.02]], {n: 20}); }
  B.tube('white', [-20, y1 + 1.1, -44], [-13, y1 + 1.1, -44], 0.9, {n: 22, grid: 2}); for (const x of [-18.6, -14.4]) B.box(TRIM, [x - 0.12, y1, -44.8], [x + 0.12, y1 + 0.8, -43.2], {cut: 0.02});
  B.pipe('steel', [[-13, y1 + 1.1, -44], [-9, y1 + 1.1, -44], [-9, y1 + 0.3, -44], [-9, y1 + 0.3, -36], [-30, y1 + 0.3, -36]], 0.1, {n: 8, grid: 5});
  for (let i = 0; i < 5; i++) { const x = -8 + i * 5.2; B.at([x, y1 + 1.1, -42], 180, () => { B.box('solar', [-2.3, -0.03, -1.3], [2.3, 0.03, 1.3], {cut: 0, grid: 3}); B.box('steel', [-2.35, -0.05, -1.35], [2.35, -0.03, 1.35], {cut: 0, grid: 9}); }, 58); B.tube(TRIM, [x, y1, -42], [x, y1 + 1.1, -42], 0.06, {n: 6}); }
}

function shed(B, P) {
  const R = P.solids.find((s) => s.id === 'shed_roof');
  B.part('far');
  B.box('concrete', [24, -0.05, -50.9], [46.9, 0.026, -25.4], {cut: 0.01, grid: 1.6, skip: 'y'});
  B.box(ARMY, [R.min[0], 5.55, R.min[2]], [R.max[0], 6, R.max[2]], {cut: 0.05, grid: 3});
  B.box(['orange', {tint: 0.8}], [R.min[0], 5.62, R.max[2]], [R.max[0], 5.9, R.max[2] + 0.05], {cut: 0.01, grid: 3});
  for (const x of [24.4, 31.6, 38.8, 46.4]) { B.box(ARMY2, [x - 0.2, 0, -26.7], [x + 0.2, 5.55, -26.3], {cut: 0.03, grid: 2}); B.box('hazard', [x - 0.23, 0.2, -26.73], [x + 0.23, 1.5, -26.27], {cut: 0.01}); B.box(TRIM, [x - 0.12, 5.1, -50.8], [x + 0.12, 5.56, -26.2], {cut: 0.02, grid: 4}); }
  for (let z = -48; z < -27; z += 4.2) B.box(TRIM, [24.1, 5.35, z - 0.07], [46.8, 5.56, z + 0.07], {cut: 0, grid: 6});
  for (const x of [28, 35.2, 42.4]) for (const z of [-32, -44]) { B.box(TRIM, [x - 0.75, 5.2, z - 0.16], [x + 0.75, 5.3, z + 0.16], {cut: 0.02}); B.lamp('cold', [x - 0.7, 5.18, z - 0.12], [x + 0.7, 5.202, z + 0.12], {power: 120, cut: 0}); }
  // The back wall is the fort's own: tools, wheels, a hose, the parts of a car.
  B.part('yard', {sun: 1, cast: true, near: 500, grid: 1.2});
  for (const x of [26.2, 34.8, 43]) facing(B, [x, 0, -50.7], 180, () => { rack(B, 3.2, 0.7, 0.95, 2.3, {mat: 'plate', post: 'orange'}); for (const y of [0.18, 0.95, 1.5]) B.at([0, y, 0], 0, () => clutter(B, 3.0, 0, 0.6, {seed: Math.round(x * 3 + y * 10), kinds: ['box', 'tin', 'box'], fill: 0.85})); });
  for (let i = 0; i < 4; i++) wheel(B, [45.6, 0.36 + i * 0.36, -46.8], 0.62, 0.34);
  for (let i = 0; i < 3; i++) bottle(B, [24.9, 0.03, -47 + i * 0.36], {r: 0.14, h: 1.3, mat: ['orange', 'white', 'teal'][i]});
}
/** A wheel lying flat, or standing (`stand`: the yaw of its axle). */
export function wheel(B, p, r, w, stand = null) {
  B.at(p, stand ?? 0, () => {
    B.lathe('rubber', [0, 0, 0], [[r * 0.55, -w / 2], [r * 0.92, -w / 2], [r, -w * 0.32], [r, w * 0.32], [r * 0.92, w / 2], [r * 0.55, w / 2]], {n: 26});
    B.lathe('steel', [0, 0, 0], [[0.001, w * 0.28], [r * 0.22, w * 0.3], [r * 0.3, w * 0.2], [r * 0.5, w * 0.24], [r * 0.56, w * 0.46]].reverse(), {n: 20, two: true});
    for (let i = 0; i < 22; i++) { const a = i / 22 * Math.PI * 2; B.obox('rubber', [Math.sin(a) * r, 0, Math.cos(a) * r], [r * 0.13, w * 0.86, r * 0.07], a * 180 / Math.PI, 0, 0, {cut: 0}); }
  }, stand === null ? 0 : 90);
}

// ---------- the rooms ----------

const lines = (B, r, mat, power, n = 2, w = 0.14) => { const y = r.max[1], long = r.max[0] - r.min[0] > r.max[2] - r.min[2]; for (let i = 0; i < n; i++) { const t = (i + 0.5) / n; if (long) { const z = r.min[2] + (r.max[2] - r.min[2]) * t; strip(B, [r.min[0] + 0.8, y, z], [r.max[0] - 0.8, y, z], {mat, w, power}); } else { const x = r.min[0] + (r.max[0] - r.min[0]) * t; strip(B, [x, y, r.min[2] + 0.8], [x, y, r.max[2] - 0.8], {mat, w, power}); } } };
const probes = (B, r, y = 0) => { const nx = Math.max(1, Math.round((r.max[0] - r.min[0]) / 4)), nz = Math.max(1, Math.round((r.max[2] - r.min[2]) / 4)); for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) B.probe('in', [r.min[0] + (r.max[0] - r.min[0]) * (i + 0.5) / nx, r.min[1] + y + 1.2, r.min[2] + (r.max[2] - r.min[2]) * (j + 0.5) / nz]); };

function duty(B, r, P) {
  lines(B, r, 'cold', 34, 2);
  probes(B, r);
  B.light([-6, 3, -29], COLD, 14, 10); B.light([0, 3, -31], COLD, 10, 9);
  // The desk: a wall for the elbows, two screens for the officer, a lamp, a board of keys behind.
  B.box(ARMY2, [-9, FLOOR, -30.6], [-8.2, 1.0, -26.6], {cut: 0.02, grid: 0.4}); B.box(['wood', {tint: 1.1}], [-9.08, 1.0, -30.7], [-8.0, 1.05, -26.5], {cut: 0.012, grid: 0.4}); B.box('cyan', [-8.19, 0.2, -30.5], [-8.175, 0.225, -26.7], {cut: 0});
  for (const z of [-29.6, -28.9]) { B.at([-8.75, 1.05, z], 90 - 12, () => { B.tube('dark', [0, 0, 0], [0, 0.16, 0], 0.025, {n: 8}); B.box('dark', [-0.12, 0, -0.08], [0.12, 0.012, 0.08], {cut: 0.004}); B.box('black', [-0.3, 0.14, -0.015], [0.3, 0.5, 0.015], {cut: 0.008}); B.label('ui:map', [0, 0.32, 0.016], [0, 0, 1], 0.56, 0.32, {glow: 1, draw: tactic}); }); }
  mug(B, [-8.5, 1.05, -27.5], 'white', 40); B.box('linen', [-8.8, 1.05, -28.2], [-8.5, 1.075, -27.8], {cut: 0.002});
  // The map of the district over the whole wall.
  B.part('in');
  B.box('dark', [-4.2, 1.0, -34.99], [1.4, 3.2, -34.93], {cut: 0.02}); B.label('ui:wall', [-1.4, 2.1, -34.925], [0, 0, 1], 5.4, 2.05, {glow: 0.85, px: 200, draw: tactic}); B.shineAt([-1.4, 2.1, -34.3], [.4, .8, 1], 1.1, {r: 0.6});
  // Seats for those who wait, notices, a plant.
  for (let i = 0; i < 4; i++) { const x = -6.4 + i * 0.62; B.sheet(['orange', {tint: 0.7}], 6, 8, (u, v) => { const q = (u - 0.5) * 0.52; return v < 0.5 ? [x + q, 0.46 - 0.02 * Math.cos(q * 6), -25.62 + v * 0.8] : [x + q, 0.46 + (v - 0.5) * 0.95, -25.22 + (v - 0.5) * 0.2]; }, {two: true}); } B.box('dark', [-6.75, 0.36, -25.5], [-4.2, 0.42, -25.36], {cut: 0.01}); for (const x of [-6.5, -4.5]) B.box('dark', [x - 0.03, FLOOR, -25.55], [x + 0.03, 0.4, -25.3], {cut: 0});
  B.label('wanted', [-3.2, 1.75, -25.012], [0, 0, -1], 1.5, 1.0, {draw: board, rough: 0.7}); B.box('wood', [-4.0, 1.2, -25.01], [-2.4, 1.24, -24.99], {cut: 0});
  plant(B, [3.5, FLOOR, -34.4], {h: 1.1, n: 18, r: 0.17, seed: 4, pot: ['wall', {tint: 0.7}]});
  B.label('ОРУЖЕЙНАЯ', [3.985, 2.62, -30], [-1, 0, 0], 2.2, 0.3, {fg: '#ffd9a0', bg: '#14171a', glow: 0.9}); B.box(TRIM, [3.95, 2.5, -32.1], [4.0, 2.56, -27.9], {cut: 0});
  for (let i = 0; i < 9; i++) B.tube('steel', [4.3, 1.05, -31.8 + i * 0.45], [4.3, 2.4, -31.8 + i * 0.45], 0.012, {n: 6, caps: false, grid: 9});
}
function armoury(B, r) {
  lines(B, r, 'cold', 30, 2); probes(B, r);
  B.light([12, 3, -30], COLD, 12, 10);
  B.box(ARMY2, [4.05, 0.95, -31.9], [4.55, 1.05, -28.1], {cut: 0.015, grid: 0.4});
  // Racks with rifles behind a mesh, both long walls; a bench with a lamp; a red line on the floor.
  for (const [x0, x1, z, k] of [[5.2, 10.6, -34.98, 1], [14, 19, -34.98, 1], [5.6, 18, -25.02, -1]]) {
    B.box('graphite', [x0, 0.2, Math.min(z, z + k * 0.04)], [x1, 2.3, Math.max(z, z + k * 0.04)], {cut: 0, grid: 0.6}); B.box(ARMY2, [x0, 0.1, Math.min(z, z + k * 0.45)], [x1, 0.55, Math.max(z, z + k * 0.45)], {cut: 0.015, grid: 0.5});
    for (let x = x0 + 0.3; x < x1 - 0.2; x += 0.3) rifle(B, [x, 0.56, z + k * 0.2], k > 0 ? 180 : 0);
    B.box('steel', [x0, 1.32, Math.min(z + k * 0.1, z + k * 0.16)], [x1, 1.37, Math.max(z + k * 0.1, z + k * 0.16)], {cut: 0.006}); B.lamp('cold', [x0 + 0.1, 2.32, Math.min(z + k * 0.2, z + k * 0.26)], [x1 - 0.1, 2.335, Math.max(z + k * 0.2, z + k * 0.26)], {power: 26, cut: 0});
  }
  B.box('red', [5.0, FLOOR, -27.95], [5.06, FLOOR + 0.004, -32], {cut: 0});
  B.label('ВЫДАЧА ТОЛЬКО\nПО НАРЯДУ', [19.19, 2.3, -27.3], [-1, 0, 0], 1.6, 0.6, {fg: '#f1e3c4', bg: '#5b1711', weight: 700});
}
function rifle(B, p, yaw) {
  B.at(p, yaw, () => { B.box('graphite', [-0.022, 0.3, -0.04], [0.022, 0.62, 0.04], {cut: 0}); B.tube('steel', [0, 0.6, 0], [0, 0.98, 0], 0.011, {n: 5}); B.box(['wall', {color: [.10, .12, .08]}], [-0.02, 0, -0.05], [0.02, 0.3, 0.035], {cut: 0}); B.box('dark', [-0.016, 0.42, -0.14], [0.016, 0.5, -0.03], {cut: 0}); B.box('dark', [-0.014, 0.44, 0.04], [0.014, 0.6, 0.075], {cut: 0}); });
}
function corridor(B, r) {
  for (let x = r.min[0] + 3; x < r.max[0]; x += 5.2) strip(B, [x - 0.9, r.max[1], (r.min[2] + r.max[2]) / 2], [x + 0.9, r.max[1], (r.min[2] + r.max[2]) / 2], {mat: 'cold', w: 0.2, power: 26});
  for (let x = -40; x < 18; x += 6) B.probe('in', [x, 1.2, -36.8]);
  B.light([-28, 2.6, -36.8], COLD, 8, 8); B.light([4, 2.6, -36.8], COLD, 8, 8);
  // Guiding lines on the wall, names of the rooms, a pipe under the ceiling.
  for (const [y, m] of [[1.32, ['orange', {}]], [1.4, 'cyan']]) for (const z of [-37.99, -35.61]) B.box(Array.isArray(m) ? m : ['teal', {tint: 2}], [r.min[0] + 0.05, y, Math.min(z, z + (z < -36 ? 0.004 : -0.004))], [r.max[0] - 0.05, y + 0.05, Math.max(z, z + (z < -36 ? 0.004 : -0.004))], {cut: 0, grid: 2});
  for (const [t, x, z, k] of [['СТОЛОВАЯ', -23, -35.6, -1], ['КАМЕРА', -38, -35.6, -1], ['КАЗАРМА', -28, -38, 1], ['СКЛАД', 3, -38, 1], ['ОРУЖЕЙНАЯ', 12, -35.6, -1], ['ДЕЖУРНАЯ', -5, -35.6, -1]]) B.label(t, [x, 2.68, z + k * 0.004], [0, 0, k], 1.5, 0.26, {fg: '#ffe7c0', bg: '#1a1f1d', glow: 0.5, weight: 700});
  B.tube('pale', [r.min[0], 2.78, -37.75], [r.max[0], 2.78, -37.75], 0.12, {n: 14, grid: 0.8}); B.tube('orange', [r.min[0], 2.86, -35.75], [r.max[0], 2.86, -35.75], 0.035, {n: 8, grid: 1});
}
function mess(B, r, P) {
  probes(B, r);
  for (const x of [-27, -20]) { pendant(B, [x, 2.15, -30], r.max[1], {r: 0.34, shade: ['teal', {tint: 1.6}], power: 170}); B.light([x, 2.1, -30], WARM, 10, 7); }
  strip(B, [-31, r.max[1], -26.2], [-15.5, r.max[1], -26.2], {mat: 'warm', w: 0.1, power: 22}); strip(B, [-31, r.max[1], -33.8], [-15.5, r.max[1], -33.8], {mat: 'warm', w: 0.1, power: 22});
  // The kitchen line along the west wall, trays, a board with today's dish.
  B.box(['teal', {tint: 1.5}], [-31.95, FLOOR, -34.4], [-31.2, 0.9, -29.4], {cut: 0.015, grid: 0.4}); B.box('steel', [-32, 0.9, -34.5], [-31.1, 0.94, -29.3], {cut: 0.01, grid: 0.4});
  for (let i = 0; i < 4; i++) { const z = -33.7 + i * 1.1; B.steam([-31.55, 1.01, z], {h: 0.42, r: 0.3, n: 7, k: 0.07}); B.box('steel', [-31.8, 0.94, z - 0.4], [-31.3, 1.0, z + 0.4], {cut: 0.01}); B.box([['orange', {tint: 0.6}], ['leaf', {tint: 1.6}], ['wood', {tint: 1.2}], ['blanket', {tint: 1}]][i], [-31.76, 0.99, z - 0.36], [-31.34, 1.012, z + 0.36], {cut: 0.02}); }
  B.box('steel', [-31.95, 1.62, -34.4], [-31.4, 1.66, -29.4], {cut: 0.006, grid: 0.5}); B.lamp('warm', [-31.7, 1.605, -34.2], [-31.6, 1.618, -29.6], {power: 40, cut: 0}); facing(B, [-32, 1.66, -31.9], -90, () => clutter(B, 4.8, 0, 0.4, {seed: 9, kinds: ['tin', 'jar', 'box'], fill: 0.85}));
  B.label('menu', [-31.988, 2.55, -31.9], [1, 0, 0], 2.6, 1.0, {draw: menu, rough: 0.8});
  for (const [x, z, s] of [[-15.2, -25.6, 2], [-31.4, -25.6, 6]]) plant(B, [x, FLOOR, z], {h: 0.9, n: 16, r: 0.16, seed: s, pot: 'white'});
  for (const [x, z] of [[-27.4, -29.9], [-26.5, -30.2], [-20.6, -29.8]]) mug(B, [x, 0.76, z], 'white', x * 40); void P;
}
function cell(B, r) {
  probes(B, r); B.light([-38, 2.7, -30], COLD, 6, 8);
  B.box(TRIM, [-38.8, 3.08, -30.4], [-37.4, 3.2, -29.8], {cut: 0.02}); B.lamp('cold', [-38.7, 3.06, -30.3], [-37.5, 3.082, -29.9], {power: 50, cut: 0});
  // A wash basin, scratches of the days, a slit of a window that is a lamp.
  B.box('steel', [-33.2, 0.7, -26.0], [-32.65, 0.86, -25.4], {cut: 0.03}); B.pipe('steel', [[-32.7, 1.1, -25.7], [-32.9, 1.1, -25.7], [-32.95, 1.0, -25.7]], 0.014, {n: 7}); B.box('white', [-33.4, FLOOR, -27.2], [-32.75, 0.42, -26.7], {cut: 0.06});
  B.label('days', [-43.188, 1.4, -31.4], [1, 0, 0], 1.6, 0.8, {bg: null, draw: (g, w, h) => { g.strokeStyle = '#d8d4c8'; g.lineWidth = h * 0.014; g.lineCap = 'round'; for (let i = 0; i < 5; i++) for (let k = 0; k < 2; k++) { const x = w * (0.08 + i * 0.18), y = h * (0.2 + k * 0.4); g.beginPath(); for (let q = 0; q < 4; q++) { g.moveTo(x + q * w * 0.025, y); g.lineTo(x + q * w * 0.026, y + h * 0.22); } g.moveTo(x - w * 0.015, y + h * 0.18); g.lineTo(x + w * 0.095, y + h * 0.04); g.stroke(); } }});
}
function bunks(B, r, P) {
  probes(B, r); lines(B, r, 'warm', 9, 1, 0.1);
  B.light([-34, 2.8, -43], WARM, 8, 9); B.light([-22, 2.8, -43], WARM, 8, 9);
  P.spots.filter((s) => s.kind === 'bed' && s.id.startsWith('garrison')).forEach((s, i) => {
    // A cupboard over each head with a line of light, a low wall between the beds, boots at the foot.
    const x = s.pos[0]; facing(B, [x, 0, -47.2], 180, () => { B.box(ARMY2, [-0.85, 1.5, 0], [0.85, 2.0, 0.4], {cut: 0.015, grid: 0.4}); for (const k of [-1, 1]) B.box(ARMY, [k * 0.02, 1.53, 0.4], [k * 0.82, 1.97, 0.415], {cut: 0.006}); B.lamp('warm', [-0.7, 1.485, 0.3], [0.7, 1.498, 0.36], {power: 36, cut: 0}); B.label(String(i + 1), [0.62, 1.75, 0.417], [0, 0, 1], 0.2, 0.2, {fg: '#e9dfca', bg: null, weight: 800}); });
    if (i < 5) { B.box(ARMY2, [x + 1.95, FLOOR, -47.2], [x + 2.05, 1.35, -45.4], {cut: 0.015, grid: 0.5}); }
    boots(B, [x + (i % 2 ? 0.14 : -0.16), FLOOR, -44.62], 180, 'dark'); if (i % 3 !== 2) facing(B, [x + 1.2, 0, -47.2], 180, () => coat(B, 0, 1.7, ['cloth', {color: [.12, .14, .10]}], i));
  });
  // A long chest in the middle where they clean their gear, posters, a rug.
  B.box(['wood', {tint: 0.9}], [-31, FLOOR, -41.1], [-28.6, 0.44, -40.5], {cut: 0.02, grid: 0.4}); B.label('ОТБОЙ В 22:00', [-35, 2.2, -38.61], [0, 0, -1], 1.7, 0.34, {fg: '#e9dfca', bg: '#1a1f1d'});
  B.label('poster', [-19.5, 1.9, -38.612], [0, 0, -1], 0.9, 1.25, {draw: poster, rough: 0.6});
}
function stores(B, r) {
  probes(B, r); lines(B, r, 'cold', 14, 2);
  B.light([-6, 2.9, -42], COLD, 9, 10); B.light([10, 2.9, -42], COLD, 9, 10);
  for (const [x, n] of [[4, 0], [7.4, 1], [10.8, 2], [14.2, 3]]) facing(B, [x, 0, -47.18], 180, () => { rack(B, 3.1, 0.8, 1.1, 2.9, {mat: 'plate', post: 'orange', levels: [0.2, 1.1, 2.0]}); for (const y of [0.2, 1.1, 2.0]) for (let i = 0; i < 4; i++) { if ((i * 7 + n * 3 + y * 10) % 5 < 1) continue; const g = ['ammo', 'food', 'meds', 'parts', 'water'][(i + n + Math.round(y * 3)) % 5]; B.box(GOODS[g], [-1.45 + i * 0.75, y, 0.12], [-0.83 + i * 0.75, y + 0.5, 0.68], {cut: 0.02}); B.box('dark', [-1.35 + i * 0.75, y + 0.36, 0.68], [-0.93 + i * 0.75, y + 0.42, 0.69], {cut: 0}); } });
  B.box('yellow', [-12.2, FLOOR, -43.1], [16, FLOOR + 0.004, -43.0], {cut: 0, grid: 2});
}

// ---------- the yard ----------

function yard(B, P, S) {
  // Sand bags by the door, a flag, the bench of the guards, cable drums, fuel.
  sandbags(B, -8.2, -20.6, -4.4, -20.6, 1.05, {seed: 3}); sandbags(B, 0.6, -20.6, 3.8, -20.6, 1.05, {seed: 8}); sandbags(B, -12, 45.2, -9.6, 45.2, 1.1, {seed: 5}); sandbags(B, 9.6, 45.2, 12, 45.2, 1.1, {seed: 6});
  B.tube('white', [8, 0, -20], [8, 9.5, -20], 0.055, {r2: 0.03, n: 8, grid: 3}); B.box('concrete', [7.6, 0, -20.4], [8.4, 0.3, -19.6], {cut: 0.04});
  B.sheet(['cloth', {color: [.50, .17, .035]}], 18, 8, (u, v) => [8.06 + u * 2.4, 9.3 - v * 1.5 - u * u * 0.06, -20 + 0.13 * Math.sin(u * 8 + v * 1.4) * u], {two: true}); B.sheet(['cloth', {color: [.62, .58, .50]}], 18, 2, (u, v) => [8.06 + u * 2.4, 8.78 - v * 0.42 - u * u * 0.06, -20 + 0.13 * Math.sin(u * 8 + (0.35 + v * 0.28) * 1.4) * u + 0.012], {two: true});
  for (const [x, z, y] of [[-14, -22, 0], [-15.6, -21.6, 0]]) B.at([x, 0.62, z], 25 * (y + 1), () => { B.tube(['wood', {tint: 0.9}], [-0.4, 0, 0], [-0.34, 0, 0], 0.62, {n: 24}); B.tube(['wood', {tint: 0.9}], [0.34, 0, 0], [0.4, 0, 0], 0.62, {n: 24}); B.tube('rubber', [-0.34, 0, 0], [0.34, 0, 0], 0.46, {n: 22}); });
  for (let i = 0; i < 6; i++) bottle(B, [40.4 + (i % 3) * 0.42, 0, 36 + Math.floor(i / 3) * 0.42], {r: 0.17, h: 1.35, mat: i % 2 ? 'white' : 'orange'});
  // A parked generator with a cable to the barracks; crates of old filters.
  B.box(ARMY2, [-46, 0.25, -14], [-43.2, 1.9, -10.6], {cut: 0.06, grid: 0.8}); B.box(TRIM, [-46.1, 0, -14.1], [-43.1, 0.25, -10.5], {cut: 0.03}); for (let i = 0; i < 6; i++) B.box('dark', [-43.22, 0.6 + i * 0.16, -13.6], [-43.18, 0.7 + i * 0.16, -11], {cut: 0}); cable(B, [-44.6, 1.9, -13.9], [-41, 4.6, -24], {sag: 0.7, r: 0.03});
  // Out of the wall: rocks.
  for (const [x, z, s] of [[-56, 60, 2.4], [22, 66, 1.6], [58, 40, 3], [-62, 10, 2.8], [57, -30, 2.2], [-24, 72, 1.3]]) rock(B, [x, 0, z], s, x);
  for (const [x, z] of [[-26, 24], [12, -2], [30, 20], [-4, 34], [-5.9, 50.4], [5.9, 44], [-5.4, -19.4], [20, 26], [32, -32.4], [-10, 30]]) B.probe('out', [x, 1.2, z], 1);
  B.light([-2, 4, -18], COLD, 40, 16); B.light([0, 6, 47], COLD, 60, 18); B.light([35, 4.8, -38], COLD, 50, 20);
  void S; void P; void crate; void frame; void rail;
}
/** A stone: a ball pushed in by planes. */
export function rock(B, p, size, seed = 1, mat = 'moon') {
  let s = Math.abs(Math.round(seed * 7919)) + 13; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const cuts = Array.from({length: 12}, () => { const v = [r() * 2 - 1, r() * 2 - 1, r() * 2 - 1], l = Math.hypot(...v); return [v.map((q) => q / l), 0.55 + r() * 0.32]; }), n = 14, k = 9;
  B.sheet(mat, n, k, (u, v) => { const a = u * Math.PI * 2, f = Math.PI * (v - 0.5); let q = [Math.sin(a) * Math.cos(f), Math.sin(f), Math.cos(a) * Math.cos(f)]; for (const [d, h] of cuts) { const e = q[0] * d[0] + q[1] * d[1] + q[2] * d[2] - h; if (e > 0) q = q.map((c, i) => c - d[i] * e * 0.9); } return [p[0] + q[0] * size, p[1] + (q[1] * 0.7 + 0.3) * size, p[2] + q[2] * size]; }, {flat: true});
}

// ---------- pictures ----------

function tactic(g, w, h) {
  g.fillStyle = '#04141a'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(70,170,200,.28)'; g.lineWidth = Math.max(1, h * 0.003);
  for (let i = 1; i < 12; i++) { g.beginPath(); g.moveTo(w * i / 12, 0); g.lineTo(w * i / 12, h); g.stroke(); } for (let i = 1; i < 6; i++) { g.beginPath(); g.moveTo(0, h * i / 6); g.lineTo(w, h * i / 6); g.stroke(); }
  for (const [cx, cy, n] of [[0.2, 0.4, 6], [0.62, 0.66, 7], [0.84, 0.28, 5]]) for (let k = 1; k < n; k++) { g.strokeStyle = 'rgba(80,190,215,.45)'; g.beginPath(); for (let i = 0; i <= 48; i++) { const a = i / 48 * Math.PI * 2, r = k * 0.045 * (1 + 0.2 * Math.sin(a * 3 + cx * 20 + k * 0.3)); g.lineTo(w * cx + Math.cos(a) * r * h * 1.2, h * cy + Math.sin(a) * r * h); } g.stroke(); }
  const N = [[0.44, 0.5, 'УЗЕЛ'], [0.16, 0.7, 'ЛЁД-1'], [0.3, 0.2, 'ЗАВОД'], [0.7, 0.42, 'КОРДОН'], [0.6, 0.86, '7 ВЕТРОВ'], [0.9, 0.62, '?']]; g.strokeStyle = '#ff9a3c'; g.lineWidth = h * 0.012; g.beginPath(); for (const [i, j] of [[0, 1], [0, 2], [0, 3], [3, 4], [3, 5]]) { g.moveTo(w * N[i][0], h * N[i][1]); g.lineTo(w * N[j][0], h * N[j][1]); } g.stroke();
  g.textBaseline = 'middle'; for (const [x, y, t] of N) { g.fillStyle = t === '?' ? '#ff4b33' : t === 'КОРДОН' ? '#ffe0a8' : '#8fe0f0'; g.beginPath(); g.arc(w * x, h * y, h * 0.022, 0, 7); g.fill(); g.font = `700 ${h * 0.055}px "Segoe UI"`; g.fillText(t, w * x + h * 0.04, h * y - h * 0.03); }
}
function board(g, w, h) {
  g.fillStyle = '#3a2f24'; g.fillRect(0, 0, w, h);
  const card = (x, y, cw, ch, t, c) => { g.fillStyle = c; g.fillRect(w * x, h * y, w * cw, h * ch); g.fillStyle = '#2a2420'; g.font = `800 ${h * 0.05}px "Segoe UI"`; g.fillText(t, w * (x + 0.02), h * (y + 0.07)); g.fillStyle = 'rgba(40,34,28,.55)'; for (let i = 0; i < 4; i++) g.fillRect(w * (x + 0.02), h * (y + ch - 0.22 + i * 0.05), w * cw * (0.8 - i * 0.12), h * 0.015); };
  for (const [x, y, n] of [[0.04, 0.08, 'РОЗЫСК'], [0.36, 0.05, 'РОЗЫСК'], [0.68, 0.1, 'ПРОПАЛ']]) { card(x, y, 0.27, 0.8, n, '#e4d8bc'); g.fillStyle = '#5d6f74'; g.fillRect(w * (x + 0.045), h * (y + 0.12), w * 0.18, h * 0.38); g.fillStyle = '#241d18'; g.beginPath(); g.arc(w * (x + 0.135), h * (y + 0.27), h * 0.075, 0, 7); g.fill(); g.beginPath(); g.ellipse(w * (x + 0.135), h * (y + 0.5), h * 0.13, h * 0.13, 0, Math.PI, 0); g.fill(); }
}
function menu(g, w, h) { g.fillStyle = '#16211f'; g.fillRect(0, 0, w, h); g.fillStyle = '#e9e2cc'; g.textBaseline = 'middle'; g.font = `800 ${h * 0.17}px "Segoe UI"`; g.fillText('СЕГОДНЯ', w * 0.05, h * 0.16); g.font = `600 ${h * 0.13}px "Segoe UI"`; ['Гречка с грибами', 'Суп из банки, но горячий', 'Чай без ограничений'].forEach((t, i) => g.fillText(t, w * 0.05, h * (0.4 + i * 0.2))); g.fillStyle = '#ff9a3c'; g.fillRect(w * 0.05, h * 0.265, w * 0.3, h * 0.02); }
function poster(g, w, h) { g.fillStyle = '#20302c'; g.fillRect(0, 0, w, h); g.fillStyle = '#d9772e'; g.beginPath(); g.arc(w * 0.5, h * 0.42, w * 0.33, 0, 7); g.fill(); g.fillStyle = '#101a18'; g.beginPath(); g.moveTo(w * 0.3, h * 0.72); g.lineTo(w * 0.42, h * 0.3); g.lineTo(w * 0.58, h * 0.3); g.lineTo(w * 0.7, h * 0.72); g.fill(); g.fillRect(w * 0.36, h * 0.24, w * 0.28, h * 0.07); g.fillStyle = '#f2e4c2'; g.textAlign = 'center'; g.font = `800 ${h * 0.075}px "Segoe UI"`; g.fillText('ДОРОГА', w / 2, h * 0.84); g.fillText('ДЕРЖИТСЯ НА ТЕБЕ', w / 2, h * 0.93, w * 0.9); }
