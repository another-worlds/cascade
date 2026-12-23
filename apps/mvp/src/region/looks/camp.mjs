// «Семь ветров»: three inflated houses under a wall of rock, each with a line
// of light round its front, a heater with a ring of crates to sit on, strings
// of lamps, and seven tall flags. There is no wind on the moon: a rod holds the
// cloth, which is the joke of the name. Everything is quilted, patched, warm.
import {interior, doors, standard, shell, windowIn, dock, bay, loader, ground, strip, pendant, bulkhead, bigSign, facing, cable, clutter, mug, plant, coat, boots, bottle, crate, sofa, helmet, GOODS, WARM, COLD, AMBER, FLOOR} from './common.mjs';
import {rock, cliff, scatter, heap, vein, heater, lampString, pennant, tank, toolWall, vault} from './field.mjs';
import {wheel} from './garrison.mjs';

const SAND = ['quilt', {color: [.47, .40, .29]}], ORANGE = ['quilt', {color: [.50, .20, .055]}], GREY = ['quilt', {color: [.30, .36, .37]}];
const byId = (list) => Object.fromEntries(list.map((s) => [s.id, s]));

export function camp(B, P) {
  const S = byId(P.spots), Q = byId(P.solids), D = byId(P.decor.filter((d) => d.kind === 'building'));
  B.steps = {sleep: 'wood', mess: 'wood', tools: 'concrete', '*': 'grate'}; B.rugs = [[-19.5, -22.4, -16.3, -19.0, 'carpet'], [-8.3, -6.0, -1.7, -2.0, 'wood']];
  B.haze = [0.13, 0.10, 0.065, 0.006]; B.low = [0.075, 0.071, 0.064]; B.sky = [0.028, 0.03, 0.038];

  // ----- the rock
  B.part('far', {sun: 1, cast: true, far: true, grid: 1.6});
  cliff(B, Q.rock_1, {seed: 3, cell: 1.9, keep: 'S', rough: 1.25, skip: 'N'}); cliff(B, Q.rock_2, {seed: 8, cell: 2.9, rough: 2.2, skip: 'N'}); cliff(B, Q.rock_3, {seed: 5, cell: 2.7, rough: 1.9, skip: 'N'}); cliff(B, Q.rock_4, {seed: 12, cell: 2.4, rough: 1.6}); cliff(B, Q.rock_5, {seed: 17, cell: 2.3, rough: 1.5});

  // ----- the three houses
  B.part('far');
  for (const [id, skin, stripe, collar, glow] of [['pod_sleep', SAND, ['quilt', {color: [.62, .57, .47]}], 'white', 'warm'], ['pod_mess', ORANGE, ['quilt', {color: [.60, .53, .40]}], 'white', 'amber'], ['pod_tools', GREY, ['quilt', {color: [.09, .22, .23]}], 'yellow', 'cold']]) {
    vault(B, D[id], {mat: skin, stripe, collar, glow});
    shell(B, D[id], {wall: ['pale', {tint: 0.95}], low: [id === 'pod_mess' ? ['orange', {tint: 0.75}] : id === 'pod_tools' ? ['teal', {tint: 1.3}] : 'sand', 0.9], roof: null, skip: 'xXz', grid: 0.6});
  }
  for (const [id, text] of [['sleep_lock', 'СПАЛЬНЯ'], ['mess_lock', 'КАЮТ-КОМПАНИЯ'], ['tools_lock', 'МАСТЕРСКАЯ']]) {
    const d = D[`${id}_porch`], x = (d.min[0] + d.max[0]) / 2;
    shell(B, d, {wall: ['pale', {tint: 0.9}], low: ['graphite', 0.5], roof: 'dark', skip: 'z', grid: 0.6});
    B.box('dark', [d.min[0] - 0.08, d.max[1], d.min[2]], [d.max[0] + 0.08, d.max[1] + 0.1, d.max[2] + 0.4], {cut: 0.03, grid: 1});
    facing(B, [x, d.max[1] + 0.36, d.max[2] + 0.28], 180, () => bigSign(B, text, 2.3, 0.3, {glow: 1.3, accent: id === 'tools_lock' ? 'cyan' : 'amber', far: false}));
    B.lamp('warm', [x - 0.7, d.max[1] - 0.02, d.max[2] + 0.12], [x + 0.7, d.max[1] - 0.004, d.max[2] + 0.24], {power: 260, cut: 0}); B.halo([x, d.max[1] - 0.12, d.max[2] + 0.2], WARM, 1.3, {k: 0.35});
  }

  // ----- the seven flags: tall, over the houses and the edge of the rock
  const C = [[['orange', {}], ['white', {}]], [['teal', {tint: 2.2}], ['yellow', {}]], [['white', {}], ['orange', {tint: 0.8}]], [['yellow', {}], ['graphite', {}]], [['blanket', {color: [.55, .07, .05]}], ['white', {}]], [['cloth', {color: [.10, .25, .45]}], ['orange', {}]], [['white', {}], ['teal', {tint: 2}]]];
  for (let i = 1; i <= 7; i++) { const f = Q[`flag_${i}`]; pennant(B, (f.min[0] + f.max[0]) / 2, (f.min[2] + f.max[2]) / 2, [13.5, 12.5, 15.5, 17, 15, 14, 12.5][i - 1], [6, -8, 4, -4, 9, -6, 3][i - 1], C[i - 1], {seed: i * 1.7, L: 4.4, w: 1.5}); }
  tank(B, Q.camp_water, {name: 'ВОДА', mat: 'white', band: ['orange', {tint: 0.8}]});

  // ----- round the heater
  B.part('yard', {sun: 1, cast: true, near: 420, grid: 1.1});
  for (const s of P.spots) if (s.kind === 'face') vein(B, s, {seed: +s.id.slice(5)});
  heater(B, Q.heater, {power: 1.6});
  B.sheet('wood', 40, 3, (u, v) => { const a = -u * Math.PI * 2, r = 0.62 + 2.7 * v + 0.05 * Math.sin(a * 9); return [-5 + Math.sin(a) * r, 0.03, -4 + Math.cos(a) * r]; });
  for (const i of [1, 2]) { const q = Q[`lamps_${i}`], x = (q.min[0] + q.max[0]) / 2, z = (q.min[2] + q.max[2]) / 2; B.tube('wood', [x, 0, z], [x, 4.9, z], 0.055, {n: 8, grid: 2}); B.box('concrete', [x - 0.24, 0, z - 0.24], [x + 0.24, 0.2, z + 0.24], {cut: 0.04}); }
  const p1 = [-10.5, 4.8, 3.5], p2 = [1.8, 4.8, -5.5];
  lampString(B, [-13, 4.45, -14.7], p1, {n: 12, sag: 0.9, I: 0.9}); lampString(B, p1, p2, {n: 11, sag: 1.1, I: 0.9}); lampString(B, p2, [2.6, 4.2, -17.6], {n: 9, sag: 0.8, I: 0.9}); lampString(B, p1, [-26, 4.2, -15.6], {n: 14, sag: 1.0, I: 0.8});
  // A line with washing: overalls that nobody will ever dry outside, put up for the look of it.
  cable(B, p2, [-6.4, 3.6, -15.0], {sag: 0.35, r: 0.008});
  yard(B, P, Q, S);
  dock(B, S.dock_1, '1'); loader(B, S.loader_1, Q.loader_1_post);
  bay(B, S.park_1, 1); bay(B, S.park_2, 2);

  const rooms = P.rooms;
  standard(B, P, {
    at: (p) => (rooms.some((r) => p[0] > r.min[0] && p[0] < r.max[0] && p[2] > r.min[2] && p[2] < r.max[2]) ? {name: 'in', near: 34, grid: 0.4} : {name: 'yard'}),
    mast: {mat: 'warm', I: 1300, tone: WARM, pole: 'dark'}, tables: {top: ['wood', {tint: 1.25}]}, chairs: {mat: ['yellow', {tint: 0.7}]}, beds: {frameMat: ['wood', {tint: 1.2}], blanket: ['blanket', {tint: 1.0}], mess: 0.9}, lockers: {mat: ['teal', {tint: 1.4}]},
    terminals: {'*': {mat: 'graphite'}, camp_market: {mat: ['orange', {tint: 0.55}], name: 'СКУПКА РУДЫ'}, camp_jobs: {mat: ['teal', {tint: 0.9}], accent: 'cyan', name: 'АРТЕЛЬ: НАРЯДЫ'}},
  });

  // ----- inside
  const base = {part: 'in', near: 34, grid: 0.45, floorGrid: 0.42, wall: ['quilt', {color: [.60, .52, .40]}], low: [['wood', {tint: 0.9}], 0.95], ceil: ['quilt', {color: [.66, .60, .49]}], floor: ['wood', {color: [.30, .21, .13], rough: 0.5}], fill: [0.15, 0.118, 0.08]};
  interior(B, D.pod_sleep, P, {'*': {...base, dress: sleep}});
  interior(B, D.pod_mess, P, {'*': {...base, wall: ['quilt', {color: [.62, .42, .24]}], low: [['teal', {tint: 1.6}], 0.95], fill: [0.17, 0.125, 0.08], dress: mess}});
  interior(B, D.pod_tools, P, {'*': {...base, wall: ['quilt', {color: [.44, .47, .46]}], ceil: ['quilt', {color: [.55, .57, .55]}], low: [['concrete', {tint: 0.9}], 0.95], floor: ['plate', {color: [.21, .20, .185], pattern: 'paint', rough: 0.45}], fill: [0.125, 0.128, 0.126], dress: tools}});
  for (const id of ['sleep_lock', 'mess_lock', 'tools_lock']) interior(B, D[`${id}_porch`], P, {'*': {...base, pull: 0.006, wall: ['pale', {tint: 0.85}], low: ['hazard', 0.16], rail: null, ceil: 'pale', floor: 'grate', grid: 0.4, dress: (b, r) => { const x = (r.min[0] + r.max[0]) / 2, z = (r.min[2] + r.max[2]) / 2; strip(b, [x - 0.5, r.max[1], z], [x + 0.5, r.max[1], z], {mat: 'warm', w: 0.3, power: 46}); b.probe('in', [x, 1.2, z]); }}}, {opens: P.decor.filter((d) => d.kind === 'building' && !d.id.endsWith('porch')).flatMap((d) => d.opens)});
  doors(B, P, {'*': {mat: ['pale', {tint: 0.8}], sun: 0}, sleep_lock_out: {mat: ['sand', {}]}, mess_lock_out: {mat: ['orange', {tint: 0.8}]}, tools_lock_out: {mat: ['teal', {tint: 1.6}]}});
  B.part('in');
  for (const d of Object.values(D)) for (const o of d.opens.filter((q) => q.as === 'window')) windowIn(B, o, {mat: ['wood', {tint: 0.8}], bars: 2});

  ground(B, -56, -47, 52, 62, Object.values(D), 1.5);
  for (const w of [S.dock_1.path, S.dock_1.out]) B.ruts(w, 2.9, 0.9);
  B.ruts([[-18.5, 44], [-18.5, 28], [-17, 18], [-16, 10]], 1.9, 0.8); B.ruts([[-4, 50], [-14, 34], [-21, 22], [-21, 10]], 1.9, 0.6);
  for (const [x, z, r] of [[-5, -4, 4.4], [-15, -11.5, 5], [-31.5, -11, 3], [8, -13, 3], [18.2, -38, 4], [-30, -43, 5], [-15, -43, 5], [6, -42.5, 5]]) B.trodden(x, z, r, r * 0.8, 0.6);
  void helmet; B.walks = [{a: [-12, -40], b: [16, -37.4], n: 1, v: 0.9, figure: 'docker', suit: true}, {a: [-28.5, -10], b: [-9, -11], n: 1, v: 1.0, figure: 'mechanic', suit: true}];
  B.figures = {camp_cook: 'woman', camp_player: 'docker', camp_smith: 'mechanic', camp_old: 'woman', camp_young: 'docker', camp_trader: 'stoker', camp_digger: 'docker'};
  B.nav = [[-2, 17.4, -30.5, 0, 0], [44, 9.2, -40, 0, 0.5], [-50, 11, -44, 0, 0.7]];
}

// ---------- the yard ----------

function yard(B, P, Q, S) {
  // The scales and the bunker: a grate, a slanted belt to a hopper on legs, a number that shines.
  { const {min: a, max: b} = Q.ore_hopper;
    B.box(['yellow', {tint: 0.8}], a, [b[0], 0.95, b[2]], {cut: 0.04, grid: 0.7}); B.box('grate', [a[0] + 0.15, 0.95, a[2] + 0.15], [b[0] - 0.15, 1.0, b[2] - 0.15], {cut: 0}); for (const [p, q] of [[[a[0], .95, a[2]], [b[0], b[1], a[2] + .15]], [[a[0], .95, b[2] - .15], [b[0], b[1], b[2]]], [[a[0], .95, a[2]], [a[0] + .15, b[1], b[2]]], [[b[0] - .15, .95, a[2]], [b[0], b[1], b[2]]]]) B.box('dark', p, q, {cut: 0.02});
    B.box('hazard', [a[0], 0.1, b[2] - 0.004], [b[0], 0.35, b[2] + 0.012], {cut: 0});
    B.at([(a[0] + b[0]) / 2, 0, a[2]], 0, () => {
      const p = [0, 0.75, 0.5], q = [0, 3.7, -2.1];
      for (const x of [-0.5, 0.5]) B.tube(['yellow', {tint: 0.8}], [x, p[1], p[2]], [x, q[1], q[2]], 0.07, {n: 6, grid: 1});
      B.sheet('rubber', 1, 10, (u, v) => [(u - 0.5) * 0.9, p[1] + (q[1] - p[1]) * v + 0.06, p[2] + (q[2] - p[2]) * v]); for (let i = 1; i < 9; i++) { const v = i / 9; B.box('dark', [-0.45, p[1] + (q[1] - p[1]) * v + 0.05, p[2] + (q[2] - p[2]) * v - 0.03], [0.45, p[1] + (q[1] - p[1]) * v + 0.13, p[2] + (q[2] - p[2]) * v + 0.03], {cut: 0}); }
      for (const [x, z] of [[-1.3, -3.4], [1.3, -3.4], [-1.3, -1.7], [1.3, -1.7]]) B.tube('dark', [x, 0, z], [x, 2.4, z], 0.07, {n: 6});
      B.box(['orange', {tint: 0.8}], [-1.5, 2.3, -3.6], [1.5, 3.55, -1.6], {cut: 0.08, grid: 0.8}); heapIn(B, 0, 3.5, -2.6);
    });
    // The scale itself, its board and its printer are drawn by labour/scales.mjs; here is only the lamp over them.
    B.tube('dark', [b[0] + 0.18, 0, b[2] - 0.44], [b[0] + 0.18, 3.1, b[2] - 0.44], 0.045, {n: 8, grid: 1}); B.tube('dark', [b[0] + 0.18, 3.05, b[2] - 0.44], [b[0] - 0.9, 3.25, b[2] + 0.1], 0.03, {n: 6}); B.box('yellow', [b[0] - 1.25, 3.16, b[2] - 0.05], [b[0] - 0.75, 3.27, b[2] + 0.25], {cut: 0.025}); B.lamp('warm', [b[0] - 1.2, 3.145, b[2] - 0.01], [b[0] - 0.8, 3.161, b[2] + 0.21], {power: 760, cut: 0}); B.halo([b[0] - 1, 3.05, b[2] + 0.1], WARM, 1.4, {k: 0.4}); }
  // The gallery that is shut, its rails, a cart with ore.
  { B.box('concrete', [22.6, 0, -46.6], [23.2, 3.4, -45.6], {cut: 0.05}); B.box('concrete', [26.8, 0, -46.6], [27.4, 3.4, -45.6], {cut: 0.05}); B.box('concrete', [22.6, 3.4, -46.6], [27.4, 4.0, -45.5], {cut: 0.05, grid: 1}); B.box(['wall', {color: [.09, .10, .10]}], [23.2, 0.02, -46.2], [26.8, 3.4, -46.0], {cut: 0, grid: 0.6}); B.box('hazard', [23.2, 0.05, -46.0], [26.8, 0.5, -45.97], {cut: 0}); for (const x of [23.9, 24.9, 25.9]) B.box('dark', [x - 0.05, 0.5, -46.0], [x + 0.05, 3.4, -45.94], {cut: 0});
    B.label('ШТОЛЬНЯ №1\nЗАКРЫТА', [25, 2.3, -45.93], [0, 0, 1], 2.2, 0.8, {fg: '#1a1712', bg: '#d99a2b', weight: 800, glow: 0.4}); B.box('red', [24.8, 4.0, -45.7], [25.2, 4.16, -45.5], {cut: 0.02}); B.halo([25, 4.1, -45.4], [1, .06, .03], 1.4, {k: 0.5}); B.shineAt([25, 3.95, -45.2], [1, .08, .04], 2.4, {r: 0.05});
    for (const z of [-44.75, -43.75]) B.box('steel', [19.5, 0.02, z - 0.03], [25.6, 0.09, z + 0.03], {cut: 0, grid: 2}); for (let x = 19.8; x < 25.6; x += 0.7) B.box('wood', [x - 0.09, 0, -45.0], [x + 0.09, 0.04, -43.5], {cut: 0});
    const {min: a, max: b} = Q.camp_cart; B.box(['orange', {tint: 0.6}], [a[0], 0.42, a[2]], [b[0], b[1], b[2]], {cut: 0.06, grid: 0.5}); B.box('dark', [a[0] + 0.1, 0.24, a[2] + 0.2], [b[0] - 0.1, 0.42, b[2] - 0.2], {cut: 0}); for (const x of [a[0] + 0.35, b[0] - 0.35]) for (const z of [-44.75, -43.75]) B.tube('steel', [x, 0.24, z - 0.04], [x, 0.24, z + 0.04], 0.17, {n: 14}); heapIn(B, (a[0] + b[0]) / 2, b[1] - 0.04, (a[2] + b[2]) / 2, 0.85, 0.55); }
  // The drill on three feet, its hose and its lamp.
  { const {min: a, max: b} = Q.camp_rig, c = [(a[0] + b[0]) / 2, 0, (a[2] + b[2]) / 2];
    B.at(c, 0, () => { for (let i = 0; i < 3; i++) { const t = i * 2.094 + 0.5; B.tube('steel', [Math.sin(t) * 0.85, 0, Math.cos(t) * 0.85], [0, 1.75, 0], 0.035, {n: 6}); } B.box(['yellow', {}], [-0.22, 1.05, -0.22], [0.22, 1.75, 0.22], {cut: 0.05}); B.tube('dark', [0, 1.4, -0.2], [0, 1.4, -0.75], 0.16, {n: 14}); B.tube('steel', [0, 1.4, -0.75], [0, 1.4, -2.0], 0.045, {n: 8}); B.tube('dark', [0, 1.4, -2.0], [0, 1.4, -2.14], 0.07, {n: 8, r2: 0.01}); for (const k of [-1, 1]) B.tube('rubber', [k * 0.22, 1.55, 0.1], [k * 0.46, 1.6, 0.3], 0.025, {n: 6}); });
    B.sweep('rubber', [[c[0], 1.2, c[2] + 0.2], [c[0] + 0.3, 0.3, c[2] + 0.9], [c[0] + 1.3, 0.05, c[2] + 1.6], [c[0] + 2.6, 0.05, c[2] + 1.1], [c[0] + 4, 0.05, c[2] + 2.0]], 0.035, {n: 6, bend: 0.4});
    heap(B, -33.2, -45.4, 1.5, 0.5, {seed: 4, stones: 9}); heap(B, -26.5, -45.6, 1.9, 0.7, {seed: 7, stones: 12}); heap(B, 6.6, -45.5, 1.7, 0.6, {seed: 9, stones: 10}); heap(B, -10.8, -45.5, 1.4, 0.45, {seed: 14, stones: 8}); }
  // Work lamps on feet, turned to the veins.
  for (const [x, z, k] of [[-27, -41.4, 0.3], [-3, -41.2, -0.2], [13.5, -41.6, 0.2], [-40.5, -41.8, -0.3]]) { for (let i = 0; i < 3; i++) { const t = i * 2.094; B.tube('dark', [x + Math.sin(t) * 0.5, 0, z + Math.cos(t) * 0.5], [x, 1.5, z], 0.018, {n: 5}); } B.tube('dark', [x, 1.4, z], [x, 2.3, z], 0.022, {n: 6}); B.at([x, 2.3, z], 0, () => { B.box(['yellow', {}], [-0.3, -0.12, -0.08], [0.3, 0.14, 0.08], {cut: 0.02}); B.lamp('warm', [-0.26, -0.09, -0.1], [0.26, 0.11, -0.08], {dir: [0, 0, -1], power: 1500, cut: 0, halo: 1.6}); }, -6); void k; }
  // The trailer: a bed on four wheels with a folded panel, hoses, a box.
  { const {min: a, max: b} = Q.camp_trailer, x = (a[0] + b[0]) / 2; B.box(['graphite', {}], [a[0] + 0.3, 0.62, a[2]], [b[0] - 0.3, 0.8, b[2]], {cut: 0.03, grid: 1}); for (const k of [-1, 1]) for (const z of [a[2] + 1.6, b[2] - 1.6]) wheel(B, [x + k * 1.3, 0.55, z], 0.55, 0.34, 90);
    B.box(['orange', {tint: 0.7}], [a[0] + 0.45, 0.8, a[2] + 0.2], [b[0] - 0.45, 1.7, a[2] + 2.0], {cut: 0.05, grid: 0.7}); for (let i = 0; i < 5; i++) B.tube('steel', [x - 0.9 + i * 0.22, 0.9, a[2] + 2.3], [x - 0.9 + i * 0.22, 0.9, b[2] - 0.2], 0.075, {n: 8, grid: 2}); B.tube('teal', [x + 0.65, 1.25, b[2] - 2.6], [x + 0.65, 1.25, b[2] - 0.4], 0.42, {n: 18, grid: 1}); B.tube('dark', [x, 0.7, b[2]], [x, 0.45, b[2] + 1.6], 0.06, {n: 6}); }
  // Bottles of air by the airlocks, crates, a bench of planks, a sledge.
  for (const [x, z, n] of [[-28.7, -15.5, 4], [-5.4, -14.5, 3], [11.6, -17.4, 5]]) { for (let i = 0; i < n; i++) bottle(B, [x + i * 0.31, 0, z], {r: 0.13, h: 1.25, mat: ['teal', 'white', 'orange'][(i + Math.round(Math.abs(x))) % 3]}); B.box('steel', [x - 0.18, 0.72, z + 0.13], [x + (n - 1) * 0.31 + 0.18, 0.77, z + 0.15], {cut: 0}); }
  scatter(B, [[-48, -36, 7, 12, 0.7], [48, -30, 8, 12, 0.8], [30, -43, 5, 9, 0.45], [-46, 24, 9, 8, 0.5], [46, 30, 10, 9, 0.6], [8, 52, 8, 7, 0.45], [-38, -8, 5, 7, 0.3]], {seed: 21});
  for (const [x, z, s, n] of [[-53, -28, 2.6, 1], [55, -20, 3, 2], [-56, 18, 2.2, 3], [54, 26, 2.4, 4]]) rock(B, [x, -0.2, z], s, n * 3.3);
  // Posts with lamps along the way in.
  for (const [x, z] of [[-7, 50], [7, 50], [-7, 42], [-9, 34], [7, 58], [-7, 58]]) { B.tube('yellow', [x, 0, z], [x, 0.85, z], 0.06, {n: 8}); B.box('amber', [x - 0.05, 0.85, z - 0.05], [x + 0.05, 0.93, z + 0.05], {cut: 0.01}); B.halo([x, 0.95, z], AMBER, 0.8, {k: 0.45}); B.shineAt([x, 1.05, z], AMBER, 1.0, {r: 0.04}); }
  for (const [x, z] of [[-4.3, -1.7], [-4.3, -6.3], [-7.6, -4], [-2.2, -4], [-16.6, -13], [-30, -44], [18, -38.5], [25, 8], [-18, 12], [0, 40], [8, -12], [-9, -11], [-12, -40], [16, -37.4], [-28.5, -10]]) B.probe('out', [x, 1.2, z], 1);
  B.light([-5, 1.4, -4], [1, .45, .15], 26, 10); B.light([-15.4, 2.9, -13.4], WARM, 18, 10);
  void P; void S; void crate; void COLD;
}
/** Ore heaped in a tub. */
function heapIn(B, x, y, z, rx = 1.2, rz = 0.8) { for (let i = 0; i < 14; i++) { const a = i * 2.4, r = Math.sqrt(i / 14); rock(B, [x + Math.cos(a) * r * rx, y - 0.14 + 0.16 * (1 - r), z + Math.sin(a) * r * rz], 0.2 + (i * 37 % 10) * 0.012, i + 3, i % 4 ? 'moon' : ['steel', {color: [.16, .19, .26], rough: 0.4}], {n: 7}); } }

// ---------- the rooms ----------

const probes = (B, r) => { const nx = Math.max(1, Math.round((r.max[0] - r.min[0]) / 4)), nz = Math.max(1, Math.round((r.max[2] - r.min[2]) / 4)); for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) B.probe('in', [r.min[0] + (r.max[0] - r.min[0]) * (i + 0.5) / nx, r.min[1] + 1.2, r.min[2] + (r.max[2] - r.min[2]) * (j + 0.5) / nz]); };
/** Hoops under the skin, each with a thin line of light on its upper part. */
function hoops(B, r, n, mat = ['wood', {tint: 1.1}], light = null) {
  for (let i = 0; i <= n; i++) { const x = r.min[0] + 0.06 + (r.max[0] - r.min[0] - 0.12) * i / n, y = r.max[1]; for (const z of [r.min[2], r.max[2]]) { const k = z === r.min[2] ? 1 : -1; B.box(mat, [x - 0.05, FLOOR, Math.min(z, z + k * 0.09)], [x + 0.05, y - 0.35, Math.max(z, z + k * 0.09)], {cut: 0.012, grid: 0.6}); B.box(mat, [x - 0.05, y - 0.35, Math.min(z, z + k * 0.09)], [x + 0.05, y, Math.max(z, z + k * 0.09)], {cut: 0.012}); B.obox(mat, [x, y - 0.2, z + k * 0.22], [0.09, 0.09, 0.5], 0, k * 45, 0, {cut: 0.01}); } B.box(mat, [x - 0.05, y - 0.09, r.min[2]], [x + 0.05, y, r.max[2]], {cut: 0.012, grid: 0.6}); }
  void light;
}

function sleep(B, r, P) {
  probes(B, r); hoops(B, r, 4);
  B.light([-34.5, 2.3, -21], WARM, 9, 9); B.light([-28.5, 2.3, -21], WARM, 9, 9);
  pendant(B, [-31.5, 2.12, -20.4], r.max[1], {r: 0.3, shade: ['orange', {tint: 0.9}], power: 190}); lampString(B, [-37.5, 2.6, -18.2], [-25.5, 2.6, -18.6], {n: 15, sag: 0.3, I: 0.35, size: 0.035, k: 0.3});
  // Each bed has its own corner: a shelf with a lamp, a curtain, what its owner hung up.
  P.spots.filter((s) => s.id.startsWith('camp_bed')).forEach((s, i) => {
    const x = s.pos[0]; facing(B, [x, 0, r.min[2]], 180, () => { B.box(['wood', {tint: 1.2}], [-0.55, 1.35, 0.02], [0.55, 1.39, 0.28], {cut: 0.006}); clutter(B, 1.0, 1.39, 0.24, {seed: 11 + i * 5, kinds: ['book', 'tin', 'jar'], fill: 0.8}); B.lamp('warm', [-0.4, 1.33, 0.2], [0.4, 1.345, 0.25], {power: 52, cut: 0}); });
    B.label(`photo${i}`, [x + 0.1, 1.95, r.min[2] + 0.02], [0, 0, 1], 0.7, 0.46, {draw: photo(i), rough: 0.5});
    const cx = x + (i < 2 ? 0.85 : -0.85); B.sheet(['cloth', {color: [[.09, .21, .20], [.42, .16, .05], [.34, .27, .10], [.13, .16, .26]][i]}], 26, 8, (u, v) => [cx + 0.045 * Math.sin(u * 52), 2.5 - v * 2.2, r.min[2] + 0.1 + u * 1.5 * (0.45 + 0.02 * v)], {two: true}); B.tube('brass', [cx, 2.5, r.min[2]], [cx, 2.5, r.min[2] + 2.2], 0.013, {n: 6});
    boots(B, [x + (i % 2 ? 0.62 : -0.62), FLOOR, -23.1], 180 + i * 9, ['cloth', {color: [.10, .085, .07]}]);
  });
  B.box(['blanket', {color: [.30, .09, .05]}], [-34.2, FLOOR, -21.9], [-28.8, FLOOR + 0.012, -18.7], {cut: 0, grid: 0.4}); B.box(['linen', {tint: 0.7}], [-34.0, FLOOR + 0.012, -21.7], [-29.0, FLOOR + 0.016, -21.5], {cut: 0}); B.box(['linen', {tint: 0.7}], [-34.0, FLOOR + 0.012, -19.1], [-29.0, FLOOR + 0.016, -18.9], {cut: 0});
  // Coats and helmets by the door; the plant that everybody waters.
  facing(B, [-28.6, 0, r.max[2]], 0, () => { B.box(['wood', {}], [-1.6, 1.68, 0], [1.6, 1.78, 0.03], {cut: 0.006}); [['cloth', {color: [.42, .17, .05]}], ['cloth', {color: [.13, .19, .17]}], ['cloth', {color: [.34, .30, .22]}]].forEach((m, i) => coat(B, -1.1 + i * 0.75, 1.72, m, i + 4)); });
  plant(B, [-26.0, FLOOR, -17.0], {h: 1.0, n: 20, r: 0.18, seed: 12, pot: 'white'}); plant(B, [-37.1, FLOOR, -20.4], {h: 0.7, n: 16, r: 0.14, seed: 7, pot: ['orange', {tint: 0.8}]});
}

function mess(B, r, P) {
  probes(B, r); hoops(B, r, 4, ['wood', {tint: 0.9}]);
  pendant(B, [-15, 1.98, -22.4], r.max[1], {r: 0.36, shade: ['orange', {}], power: 230}); B.light([-15, 1.9, -22.4], WARM, 11, 8); B.light([-8.6, 2.2, -21], WARM, 8, 7);
  lampString(B, [-19.5, 2.75, -16.4], [-6.5, 2.75, -16.6], {n: 16, sag: 0.32, I: 0.45, size: 0.04, k: 0.3}); lampString(B, [-19.5, 2.75, -24.6], [-6.5, 2.75, -24.4], {n: 16, sag: 0.32, I: 0.45, size: 0.04, k: 0.3});
  // The stove: a steel top, pots, a hood with a lamp, a shelf of jars, spoons on hooks.
  { const {min: a, max: b} = P.solids.find((q) => q.id === 'camp_stove');
    B.box(['teal', {tint: 1.5}], [a[0], FLOOR, a[2]], [b[0], 0.86, b[2]], {cut: 0.015, grid: 0.4}); B.box('steel', [a[0] - 0.03, 0.86, a[2] - 0.03], [b[0], 0.9, b[2] + 0.03], {cut: 0.01, grid: 0.3});
    B.steam([-6.74, 1.2, -21.9], {h: 0.6, r: 0.26, n: 9, k: 0.12}); B.steam([-6.74, 1.26, -20.2], {h: 0.7, r: 0.3, n: 9, k: 0.12});
    for (const [z, rr, h, m] of [[-21.9, 0.16, 0.24, 'steel'], [-21.3, 0.13, 0.15, ['orange', {tint: 0.8}]], [-20.2, 0.19, 0.3, 'steel']]) { B.lathe(m, [-6.74, 0.9, z], [[0.001, 0.0], [rr, 0], [rr, h], [rr * 1.04, h + 0.012]], {n: 20}); B.lathe(m, [-6.74, 0.9 + h, z], [[rr * 1.0, 0.012], [rr * 0.6, 0.05], [0.02, 0.06], [0.02, 0.09], [0.001, 0.095]], {n: 20}); B.box('heat', [-6.9, 0.895, z - 0.13], [-6.58, 0.903, z + 0.13], {cut: 0}); }
    B.box('steel', [-6.98, 1.95, -22.1], [-6.4, 2.12, -19.9], {cut: 0.03, grid: 0.5}); B.box('steel', [-6.75, 2.1, -21.3], [-6.4, r.max[1], -20.7], {cut: 0.03}); B.lamp('warm', [-6.86, 1.93, -21.9], [-6.66, 1.945, -20.1], {power: 70, cut: 0});
    B.box(['wood', {tint: 1.1}], [-6.62, 1.44, -22.2], [-6.4, 1.48, -19.8], {cut: 0.006}); facing(B, [-6.4, 1.48, -21], 90, () => clutter(B, 2.3, 0, 0.2, {seed: 31, kinds: ['jar', 'jar', 'tin'], fill: 0.95})); B.tube('steel', [-6.44, 1.3, -22.1], [-6.44, 1.3, -19.9], 0.008, {n: 6}); for (let i = 0; i < 7; i++) { const z = -22 + i * 0.3; B.tube('steel', [-6.47, 1.3, z], [-6.47, 1.06, z], 0.006, {n: 5}); B.ball(i % 2 ? 'steel' : ['wood', {}], [-6.47, 1.03, z], [0.012, 0.04, 0.03], {n: 7, rows: 5}); } }
  // The soft corner: a sofa of quilts under the guitar, a rug, checkers on a crate.
  B.box(['blanket', {color: [.09, .20, .19]}], [-19.5, FLOOR, -22.4], [-16.3, FLOOR + 0.012, -19.0], {cut: 0, grid: 0.4}); for (const z of [-22.2, -19.4]) B.box(['linen', {tint: 0.7}], [-19.4, FLOOR + 0.012, z], [-16.4, FLOOR + 0.016, z + 0.18], {cut: 0}); for (const z of [-21.7, -19.8]) B.box(['orange', {tint: 0.8}], [-19.4, FLOOR + 0.012, z], [-16.4, FLOOR + 0.016, z + 0.09], {cut: 0});
  sofa(B, [-19.15, FLOOR, -20.7], -90, 2.6, {mat: ['blanket', {color: [.44, .15, .05]}], throwOver: ['blanket', {color: [.40, .30, .13]}], seats: 3, base: ['wood', {tint: 0.9}]});
  { const x = -17.6, z = -20.7; B.box(['wood', {tint: 1.1}], [x - 0.33, FLOOR, z - 0.38], [x + 0.33, 0.39, z + 0.38], {cut: 0.015, grid: 0.4}); B.box(['wood', {tint: 0.7}], [x - 0.26, 0.39, z - 0.26], [x + 0.26, 0.415, z + 0.26], {cut: 0.004}); for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) if ((i + j) % 2) B.box(['wood', {color: [.62, .48, .28]}], [x - 0.24 + i * 0.06, 0.415, z - 0.24 + j * 0.06], [x - 0.18 + i * 0.06, 0.4165, z - 0.18 + j * 0.06], {cut: 0});
    for (const [i, j, m] of [[1, 0, 'white'], [3, 0, 'white'], [0, 1, 'white'], [4, 1, 'white'], [2, 3, 'white'], [5, 4, 'orange'], [3, 6, 'orange'], [6, 5, 'orange'], [1, 6, 'orange'], [7, 6, 'orange']]) B.tube(m, [x - 0.21 + i * 0.06, 0.416, z - 0.21 + j * 0.06], [x - 0.21 + i * 0.06, 0.43, z - 0.21 + j * 0.06], 0.022, {n: 12}); mug(B, [x + 0.22, 0.39, z + 0.32], ['teal', {tint: 2}], 60); }
  B.at([-19.52, 2.12, -22.5], 90, () => { B.box(['wood', {tint: 0.8}], [-0.05, -0.2, 0], [0.05, 0.05, 0.02], {cut: 0.004}); B.tube('brass', [0, 0, 0.02], [0, 0, 0.16], 0.01, {n: 6}); B.lathe(['orange', {}], [0, -0.06, 0.18], [[0.13, -0.1], [0.075, 0.06], [0.03, 0.08]], {n: 18, two: true}); B.ball('warm', [0, -0.1, 0.18], 0.04, {n: 8, rows: 5}); B.shineAt([0, -0.17, 0.2], WARM, 5.5, {r: 0.05}); B.halo([0, -0.1, 0.2], WARM, 0.6, {k: 0.35}); });
  pendant(B, [-11.9, 1.98, -19.4], r.max[1], {r: 0.3, shade: ['teal', {tint: 1.8}], power: 210});
  // The buyer's hatch: a counter inside with scales, sacks of ore, a till.
  B.box(['wood', {tint: 1.2}], [-17.2, 0.98, r.max[2] - 0.55], [-13.6, 1.04, r.max[2]], {cut: 0.01, grid: 0.4}); for (const x of [-17.1, -13.7]) B.box(['wood', {tint: 0.9}], [x - 0.03, FLOOR, r.max[2] - 0.5], [x + 0.03, 0.98, r.max[2]], {cut: 0.006});
  B.box('steel', [-16.9, 1.04, -15.85], [-16.4, 1.1, -15.5], {cut: 0.01}); B.box('dark', [-16.72, 1.1, -15.72], [-16.58, 1.24, -15.62], {cut: 0.01}); for (let i = 0; i < 3; i++) B.cushion(['sacks', {tint: 0.9 + i * 0.1}], [-16.7 + i * 0.85, 0.3, -15.72], [0.62, 0.6, 0.42], i * 17, {p: 3, py: 2.6, n: 14, rows: 8});
  // The wall of the camp: a map with pins, seven photographs, a guitar, a small flag.
  B.label('карта', [-18.0, 1.85, r.min[2] + 0.02], [0, 0, 1], 2.0, 1.25, {draw: veinsMap, rough: 0.7}); for (let i = 0; i < 4; i++) B.label(`снимок${i}`, [-15.9 + i * 0.62, 2.0 + (i % 2) * 0.14, r.min[2] + 0.02], [0, 0, 1], 0.5, 0.38, {draw: photo(i + 5), rough: 0.5});
  B.at([-19.52, 1.75, -20.6], 90, () => guitar(B)); B.label('СЕМЬ ВЕТРОВ', [r.min[0] + 0.02, 2.35, -23.4], [1, 0, 0], 2.2, 0.36, {fg: '#ffd9a0', bg: null, glow: 0.5, weight: 800});
  mug(B, [-15.4, 0.76, -22.6], 'white', 30); mug(B, [-14.4, 0.76, -22.15], ['orange', {}], 120); plant(B, [-19.1, FLOOR, -17.4], {h: 1.1, n: 22, r: 0.19, seed: 5, pot: 'white'}); plant(B, [-12.9, 1.04, -15.65], {h: 0.36, n: 14, r: 0.08, seed: 8});
}

function tools(B, r) {
  probes(B, r); hoops(B, r, 4, 'steel');
  for (const z of [-25.6, -21]) strip(B, [3.2, r.max[1] - 0.09, z], [12.8, r.max[1] - 0.09, z], {mat: 'cold', w: 0.14, power: 30});
  B.light([8, 2.4, -25], COLD, 12, 9); B.light([8, 2.4, -20.5], COLD, 9, 9);
  facing(B, [8, 0, r.min[2]], 180, () => { toolWall(B, 4.6, 1.15, 1.25, {seed: 5}); B.lamp('cold', [-2.0, 2.44, 0.2], [2.0, 2.455, 0.28], {power: 46, cut: 0}); });
  // In the middle, under its own lamp, the head of the big drill waits for new teeth.
  { const x = 8, z = -22.4; for (const k of [-0.6, 0.6]) { B.box(['yellow', {}], [x + k - 0.05, FLOOR, z - 0.5], [x + k + 0.05, 0.75, z - 0.4], {cut: 0.01}); B.box(['yellow', {}], [x + k - 0.05, FLOOR, z + 0.4], [x + k + 0.05, 0.75, z + 0.5], {cut: 0.01}); B.box(['yellow', {}], [x + k - 0.06, 0.68, z - 0.52], [x + k + 0.06, 0.78, z + 0.52], {cut: 0.012}); }
    B.at([x - 0.62, 1.12, z], 90, () => { B.lathe(['steel', {tint: 0.7, rough: 0.35}], [0, 0, 0], [[0.001, 0], [0.3, 0], [0.34, 0.03], [0.34, 0.34], [0.38, 0.36], [0.38, 0.5], [0.33, 0.62], [0.2, 1.1], [0.07, 1.36], [0.001, 1.4]], {n: 26}); for (let r2 = 0; r2 < 5; r2++) { const n = 11 - r2 * 2, q = [0.36, 0.31, 0.25, 0.19, 0.12][r2], y = [0.44, 0.66, 0.82, 0.98, 1.16][r2]; for (let i = 0; i < n; i++) { const a = i / n * 6.283 + r2; if (r2 === 2 && i % 3 === 0) continue; B.tube(['yellow', {tint: 0.8}], [Math.sin(a) * q * 0.9, y, Math.cos(a) * q * 0.9], [Math.sin(a) * (q + 0.09), y + 0.05, Math.cos(a) * (q + 0.09)], 0.03, {n: 6, r2: 0.012}); } } }, 90);
    B.box('dark', [x - 0.5, 2.18, z - 0.2], [x + 0.5, 2.26, z + 0.2], {cut: 0.02}); B.lamp('warm', [x - 0.45, 2.16, z - 0.15], [x + 0.45, 2.182, z + 0.15], {power: 110, cut: 0}); for (const k of [-0.4, 0.4]) B.tube('steel', [x + k, 2.26, z], [x + k, r.max[1], z], 0.008, {n: 5});
    B.box(['orange', {}], [x + 1.0, FLOOR + 0.1, z + 0.5], [x + 1.6, 0.82, z + 0.95], {cut: 0.02, grid: 0.4}); for (let i = 0; i < 4; i++) B.box('dark', [x + 1.04, 0.2 + i * 0.15, z + 0.95], [x + 1.56, 0.32 + i * 0.15, z + 0.962], {cut: 0.004}); for (const k of [1.08, 1.52]) for (const j of [0.58, 0.87]) B.tube('rubber', [x + k, 0.09, z + j - 0.015], [x + k, 0.09, z + j + 0.015], 0.055, {n: 10}); }
  // What stands on the bench and cannot be carried off: a vice, a lamp on an arm, a drill head in pieces.
  B.box('teal', [6.4, 0.9, -27.05], [6.75, 1.0, -26.75], {cut: 0.02}); B.box('steel', [6.42, 1.0, -27.0], [6.52, 1.12, -26.8], {cut: 0.01}); B.box('steel', [6.62, 1.0, -27.0], [6.72, 1.12, -26.8], {cut: 0.01}); B.tube('steel', [6.75, 0.96, -26.9], [6.98, 0.96, -26.9], 0.013, {n: 7});
  B.sweep('orange', [[9.6, 0.9, -27.2], [9.7, 1.4, -27.15], [9.2, 1.62, -26.95]], 0.016, {n: 7}); B.tube('orange', [9.2, 1.64, -26.95], [9.1, 1.54, -26.9], 0.05, {n: 12, r2: 0.09}); B.shineAt([9.08, 1.5, -26.88], WARM, 3.2, {r: 0.04});
  // West wall: a heavy drill on hooks, helmets, a rolled hose; east: the shelf of the data.
  facing(B, [r.min[0], 0, -23], -90, () => { B.box(['wood', {tint: 0.9}], [-3.2, 1.2, 0], [3.2, 1.26, 0.3], {cut: 0.01}); clutter(B, 6.2, 1.26, 0.28, {seed: 17, kinds: ['box', 'tin', 'box'], fill: 0.8}); for (let i = 0; i < 4; i++) { const x = -2.4 + i * 1.6; B.ball(['white', {rough: 0.2}], [x, 1.95, 0.17], [0.15, 0.17, 0.17], {n: 16, rows: 10}); B.ball(['black', {rough: 0.08}], [x, 1.95, 0.22], [0.115, 0.1, 0.14], {n: 14, rows: 8}); B.box('dark', [x - 0.16, 1.76, 0], [x + 0.16, 1.79, 0.3], {cut: 0.006}); } });
  B.box(['orange', {tint: 0.7}], [3.0, FLOOR, -20.2], [4.6, 0.72, -19.3], {cut: 0.03, grid: 0.5}); B.box('dark', [2.99, 0.6, -20.21], [4.61, 0.66, -19.29], {cut: 0}); for (let i = 0; i < 3; i++) B.tube('steel', [3.2 + i * 0.35, 0.74, -20.0], [3.4 + i * 0.35, 1.9, -19.0], 0.03, {n: 7});
  B.box('hazard', [6.0, FLOOR, -25.9], [10.0, FLOOR + 0.004, -25.8], {cut: 0}); B.label('СПРОСИ — ДАМ.\nНЕ СПРОСИШЬ — РУКИ ОТОРВУ.', [11.6, 1.95, r.min[2] + 0.02], [0, 0, 1], 1.9, 0.5, {fg: '#1c1a16', bg: '#d8cfb8', weight: 700});
  for (const x of [3.1, 12.9]) bottle(B, [x, FLOOR, -27.2], {r: 0.13, h: 1.3, mat: x < 5 ? 'orange' : 'teal'});
}

/** A guitar on a wall, in the frame where +x goes down the wall … its neck up. */
function guitar(B) { B.sheet(['wood', {color: [.42, .20, .07], rough: 0.25}], 32, 4, (u, v) => { const a = u * Math.PI * 2, r = (0.19 + 0.045 * Math.cos(2 * a) - 0.02 * Math.cos(a)) * (1 - v); return [Math.sin(a) * r, Math.cos(a) * r * 1.25 - 0.2, 0.09 * (v ? 1 : 0)]; }, {two: true}); B.box(['wood', {tint: 0.5}], [-0.022, 0.0, 0.05], [0.022, 0.62, 0.085], {cut: 0.006}); B.box(['wood', {tint: 0.5}], [-0.035, 0.6, 0.04], [0.035, 0.76, 0.07], {cut: 0.006}); B.tube('black', [0, -0.12, 0.088], [0, -0.12, 0.095], 0.045, {n: 14}); }

// ---------- pictures ----------

const photo = (i) => (g, w, h) => {
  const C = [['#c98a4b', '#3a2a22', '#f0d9a8'], ['#5f8fa3', '#1c2a33', '#e8edf0'], ['#7c8b5a', '#222b18', '#f2efc9'], ['#a65f49', '#2c1a18', '#ffd7b0'], ['#6b6f96', '#1c1d30', '#dfe1ff']][i % 5];
  g.fillStyle = '#efe7d6'; g.fillRect(0, 0, w, h); const m = h * 0.06; g.save(); g.beginPath(); g.rect(m, m, w - 2 * m, h - 2 * m); g.clip();
  const s = g.createLinearGradient(0, 0, 0, h); s.addColorStop(0, C[0]); s.addColorStop(1, C[2]); g.fillStyle = s; g.fillRect(0, 0, w, h); g.fillStyle = C[1]; g.beginPath(); g.moveTo(0, h * 0.7); for (let x = 0; x <= 10; x++) g.lineTo(w * x / 10, h * (0.62 + 0.12 * Math.sin(x * 1.9 + i * 2))); g.lineTo(w, h); g.lineTo(0, h); g.fill();
  if (i % 2) { g.beginPath(); g.arc(w * 0.68, h * 0.3, h * 0.11, 0, 7); g.fillStyle = C[2]; g.fill(); } else for (const x of [0.32, 0.48, 0.62]) { g.beginPath(); g.arc(w * x, h * 0.5, h * 0.075, 0, 7); g.fill(); g.fillRect(w * x - h * 0.09, h * 0.56, h * 0.18, h * 0.3); }
  g.restore();
};
function veinsMap(g, w, h) {
  g.fillStyle = '#d9ccae'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(90,70,45,.5)'; g.lineWidth = h * 0.005;
  for (const [cx, cy, n] of [[0.3, 0.35, 8], [0.7, 0.6, 9]]) for (let k = 1; k < n; k++) { g.beginPath(); for (let i = 0; i <= 40; i++) { const a = i / 40 * 6.283, r = k * 0.045 * (1 + 0.25 * Math.sin(a * 2 + cx * 9) + 0.12 * Math.sin(a * 5)); g.lineTo(w * cx + Math.cos(a) * r * h * 1.3, h * cy + Math.sin(a) * r * h); } g.stroke(); }
  g.fillStyle = '#3a2d1f'; g.font = `800 ${h * 0.08}px "Segoe UI"`; g.textBaseline = 'middle'; g.fillText('ЖИЛЫ', w * 0.04, h * 0.09);
  [['#8d5a9a', 0.2, 0.3, 'Li'], ['#2f7d63', 0.42, 0.52, 'Cu'], ['#4c5a78', 0.62, 0.36, 'Ti'], ['#2e9fc0', 0.8, 0.66, 'К'], ['#8d5a9a', 0.55, 0.8, 'Li']].forEach(([c, x, y, t]) => { g.fillStyle = c; g.beginPath(); g.arc(w * x, h * y, h * 0.035, 0, 7); g.fill(); g.fillStyle = '#2a2018'; g.font = `700 ${h * 0.065}px "Segoe UI"`; g.fillText(t, w * x + h * 0.05, h * y); });
  g.strokeStyle = '#b5371f'; g.lineWidth = h * 0.012; g.setLineDash([h * 0.03, h * 0.02]); g.beginPath(); g.moveTo(w * 0.05, h * 0.92); g.lineTo(w * 0.2, h * 0.3); g.lineTo(w * 0.42, h * 0.52); g.lineTo(w * 0.8, h * 0.66); g.stroke(); g.setLineDash([]);
}
