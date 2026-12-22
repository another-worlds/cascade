// «Ночлежка у шлюза»: six wooden berths like a sleeping car, a common room
// with a long window on the field. Wood, linen, orange wool, a lamp over every
// pillow: the first thing the player sees when he wakes. Outside a sand box
// under the dome with an awning, planters, a lit name.
import {room, shell, frame, windowIn, door, strip, pendant, bulkhead, bed, table, chair, locker, rack, dispenser, terminal, mug, plant, clutter, cable, coat, boots, slippers, facing, bottle, bigSign, face, ground, WARM, COLD, AMBER} from './common.mjs';

const CEIL = ['pale', {rough: 0.92}];
// The dome's own floor lies here 6 cm over the ground the feet know (its plane is flat, the moon is round): what is drawn as a floor lies over it.
const UP = 0.074;

export function hostel(B, P) {
  const D = P.decor.find((d) => d.kind === 'building'), R = Object.fromEntries(P.rooms.map((r) => [r.id, r])), S = Object.fromEntries(P.spots.map((s) => [s.id, s]));
  const opens = D.opens;
  B.steps = {bunks: 'wood', common: 'stone'}; B.rugs = [[-6.0, -1.02, -0.8, 0.33, 'carpet'], [1.25, 3.35, 2.55, 4.15, 'carpet']];
  B.sky = [0.30, 0.31, 0.33]; B.low = [0.16, 0.155, 0.15];
  B.haze = [0.16, 0.105, 0.06, 0.010];

  // ----- outside
  B.part('out', {sun: 1, cast: true, far: true, grid: 0.8});
  shell(B, D, {wall: 'sand', low: ['wall', 0.55], roof: 'pale'});
  outside(B, D, P, S);

  // ----- the sleeping room
  B.part('bunks', {near: 30, grid: 0.25});
  room(B, R.bunks, opens, {floor: ['wood', {color: [.33, .20, .105], rough: 0.42}], wall: ['pale', {tint: [.95, .89, .80]}], low: [['wood', {tint: 1.25}], 1.05], ceil: CEIL, grid: 0.28, floorGrid: 0.22, up: UP});
  B.fills.push({min: R.bunks.min, max: R.bunks.max, c: [0.185, 0.142, 0.098]}, {min: R.common.min, max: R.common.max, c: [0.20, 0.166, 0.125]});
  sleeping(B, P, S);
  mobile(B, [S.hostel_bed_1.pos[0] + 0.02, 2.5, 3.44]);
  // ----- the common room
  B.part('common', {near: 34, grid: 0.25});
  room(B, R.common, opens, {floor: ['stone', {color: [.33, .29, .24], rough: 0.36}], wall: 'pale', low: [['teal', {tint: 1.35}], 1.0], ceil: CEIL, grid: 0.28, floorGrid: 0.22, up: UP});
  common(B, P, S, R.common);

  // ----- what joins them
  const gap = opens.find((o) => o.as === 'gap');
  B.part('common');
  frame(B, gap, {mat: ['wood', {tint: 0.7}], w: 0.11, out: 0.04, step: 'dark', up: UP + 0.006});
  // A curtain of felt drawn aside.
  B.tube('brass', [0.66, 2.2, -1.5], [0.66, 2.2, 0.75], 0.012, {n: 8});
  curtain(B, [0.68, 2.19, 0.78], 0.42, 2.1, 90, 'blanket', 3);
  const front = opens.find((o) => o.as === 'door');
  door(B, S.front_door, front, {style: 'home', mat: ['orange', {tint: 0.8}], frameMat: 'dark', sun: 0, up: UP + 0.008});
  for (const o of opens.filter((q) => q.as === 'window')) windowIn(B, o, {mat: ['wood', {tint: 0.6}], bars: o.max[0] - o.min[0] > 3 ? 2 : 1, w: 0.09, sill: ['wood', {tint: 0.75}]});

  // ----- where people stand, the lamps that things and hands take
  for (const [x, z] of [[-6, -1], [-3.5, 0.6], [-1, -0.8], [2, -3], [2, 0], [2, 3.4], [4.2, 0.6], [5.7, 0.7], [3.8, -2.34], [5.6, -3.4], [6, 3]]) B.probe('in', [x, 1.15, z]);
  B.probe('out', [1.9, 1.2, 7], 0);
  B.light([4.2, 2.0, -1.6], WARM, 9, 6.5);
  B.light([-1.7, 2.3, 1.2], WARM, 5, 6);
  B.light([-4.8, 2.3, -0.6], WARM, 4, 6);
  B.light([3.4, 2.5, 2.6], WARM, 6, 6);
}

/** Folds of cloth hanging from a rail at p: `w` wide, `h` long, seen from where `yaw` looks. */
function curtain(B, p, w, h, yaw, mat, folds = 5, seed = 1) {
  facing(B, p, yaw, () => B.sheet(mat, folds * 8, 7, (u, v) => { const x = (u - 0.5) * w * (1 - 0.06 * Math.sin(v * 3)), a = u * folds * Math.PI * 2; return [x, -v * h, Math.sin(a + seed) * 0.032 * (0.6 + 0.6 * v) + 0.01 * Math.sin(v * 5 + u * 9)]; }, {two: true}));
}

// ---------- the berths ----------

const WOOD = ['wood', {tint: 1.2}], DEEP = ['wood', {tint: 0.8}];

function sleeping(B, P, S) {
  const beds = [1, 2, 3, 4, 5, 6].map((i) => S[`hostel_bed_${i}`]);
  const wool = ['blanket', ['blanket', {color: [.055, .13, .14]}], ['blanket', {color: [.30, .24, .10]}], ['blanket', {color: [.13, .15, .19]}], 'blanket', ['blanket', {color: [.20, .075, .06]}]];
  beds.forEach((s, i) => {
    bed(B, s, {blanket: wool[i], frameMat: WOOD, seed: i + 3, mess: i ? 0.35 : 1});
    const head = Math.abs(s.yaw) > 90 ? 1 : -1, wall = head > 0 ? 4.6 : -5.2, x = s.pos[0];
    // Everything of a berth in the frame of its wall: +z into the room, the head at z = 0.
    facing(B, [x, 0, wall], head > 0 ? 0 : 180, () => {
      // Two wings, a cupboard over the pillow, a lit board between them.
      for (const k of [-1, 1]) B.box(WOOD, [k * 0.5, 0, 0], [k * 0.55, 2.18, 1.16], {cut: 0.012, grid: 0.28});
      B.box(DEEP, [-0.5, 0.5, 0], [0.5, 1.72, 0.03], {cut: 0, grid: 0.2, skip: 'z'});
      B.box(WOOD, [-0.5, 1.72, 0], [0.5, 2.18, 0.42], {cut: 0.008, grid: 0.28});
      for (const k of [-1, 1]) { B.box(WOOD, [k * 0.008, 1.735, 0.42], [k * 0.485, 2.165, 0.436], {cut: 0.006}); B.box('brass', [k * 0.05, 1.76, 0.436], [k * 0.065, 1.86, 0.452], {cut: 0.003}); }
      B.lamp('warm', [-0.42, 1.704, 0.33], [0.42, 1.712, 0.38], {power: i === 0 ? 48 : 34, cut: 0});
      // A line of light on top of the cupboard, shining at the ceiling.
      B.lamp('warm', [-0.46, 2.184, 0.12], [0.46, 2.19, 0.17], {dir: [0, 1, 0], power: 52, cut: 0});
      // A shelf at the pillow with what its guest keeps there.
      B.box(DEEP, [-0.5, 1.12, 0.03], [0.5, 1.145, 0.2], {cut: 0.005});
      const it = [['mug', 'book', 'photo'], ['book', 'jar'], ['photo', 'mug'], ['book', 'book'], ['mug', 'jar'], ['photo']][i];
      it.forEach((k, q) => item(B, k, [-0.36 + q * 0.3 + i * 0.013, 1.146, 0.11], i * 7 + q));
      // The reading lamp: a brass arm and a small cone.
      B.sweep('brass', [[0.42, 1.36, 0.03], [0.42, 1.4, 0.1], [0.36, 1.44, 0.2], [0.28, 1.42, 0.25]], 0.007, {n: 7});
      B.at([0.27, 1.41, 0.255], 0, () => { B.lathe('brass', [0, 0, 0], [[0.05, -0.05], [0.038, 0], [0.012, 0.035]], {n: 14, two: true}); B.lamp('warm', [-0.022, -0.046, -0.022], [0.022, -0.036, 0.022], {power: i === 0 ? 700 : i === 3 ? 520 : 0.001, cut: 0.004, shine: 1, halo: i === 0 || i === 3 ? 0.35 : 0}); });
      B.box('dark', [-0.44, 1.22, 0.03], [-0.34, 1.29, 0.042], {cut: 0.004}); B.box('cyan', [-0.40, 1.25, 0.042], [-0.38, 1.258, 0.044], {cut: 0});
      // The number of the berth on the wing's edge, a curtain on its rail.
      B.label(String(i + 1), [0, 1.98, 0.437], [0, 0, 1], 0.12, 0.15, {fg: '#f4d9ac', bg: null, weight: 700});
      B.tube('brass', [-0.5, 2.14, 1.12], [0.5, 2.14, 1.12], 0.009, {n: 7});
    });
    const f = head > 0 ? -1 : 1, side = [1, 1, -1, 1, 1, -1][i];
    curtain(B, [x + side * 0.37, 2.13, wall + f * 1.12], 0.24, 1.55, 90, [['cloth', {color: [.36, .20, .09]}], ['cloth', {color: [.07, .13, .135]}]][i % 2], 4, i);
    // On the floor: slippers, boots, a bag.
    const ex = s.exit;
    if (i !== 2) slippers(B, [ex[0] + 0.05, UP, wall + f * 2.3], head > 0 ? 12 : 170, [['blanket', {}], ['cloth', {color: [.07, .15, .16]}], 'cloth', ['cloth', {color: [.34, .25, .13]}], ['blanket', {tint: 0.7}], ['cloth', {color: [.12, .13, .17]}]][i]);
  });
  // Between the berths: a panel with hooks, coats, a socket; a strip of light at the ceiling.
  const between = [[-2.5, 1, 0], [-5.05, 1, 1], [-2.45, -1, 2], [-5.0, -1, 3]];
  for (const [x, k, i] of between) facing(B, [x, 0, k > 0 ? 4.6 : -5.2], k > 0 ? 0 : 180, () => {
    B.box(DEEP, [-0.42, 1.55, 0], [0.42, 1.68, 0.025], {cut: 0.006});
    coat(B, -0.2, 1.62, [['cloth', {color: [.42, .19, .05]}], ['cloth', {color: [.10, .115, .13]}], ['cloth', {color: [.24, .22, .15]}], ['cloth', {color: [.06, .10, .115]}]][i], i + 2);
    if (i !== 1) coat(B, 0.2, 1.62, [['cloth', {color: [.08, .085, .10]}], ['cloth', {color: [.30, .10, .04]}], ['cloth', {color: [.17, .14, .10]}], ['cloth', {color: [.38, .34, .27]}]][i], i + 9);
    B.tube('steel', [0.02, 1.62, 0.02], [0.02, 1.62, 0.09], 0.008, {n: 6});
    // A low chest with a cushion: where one sits to pull the boots on.
    B.box(WOOD, [-0.4, 0.02, 0.02], [0.4, 0.4, 0.4], {cut: 0.012, grid: 0.28});
    B.cushion(i % 2 ? 'cloth' : 'blanket', [0, 0.435, 0.21], [0.78, 0.1, 0.36], 0, {p: 9, n: 20, rows: 5});
    B.label([PICTURES.dome, PICTURES.ring, PICTURES.peaks, PICTURES.ship][i] ? 'pic' + i : '', [0, 2.12, 0.012], [0, 0, 1], 0.62, 0.42, {draw: [PICTURES.dome, PICTURES.ring, PICTURES.peaks, PICTURES.ship][i], rough: 0.5});
    for (const [a, b] of [[[-0.33, 1.89, 0], [0.33, 1.91, 0.022]], [[-0.33, 2.33, 0], [0.33, 2.35, 0.022]], [[-0.33, 1.9, 0], [-0.31, 2.34, 0.022]], [[0.31, 1.9, 0], [0.33, 2.34, 0.022]]]) B.box(DEEP, a, b, {cut: 0.004});
  });
  // Ribs of bent wood over the room, a soft line of light along the aisle.
  for (const x of [-6.96, -5.05, -2.5, 0.12]) { B.box(WOOD, [x - 0.05, 2.74, -5.2], [x + 0.05, 2.9, 4.6], {cut: 0.02, grid: 0.4}); for (const k of [-1, 1]) B.box(WOOD, [x - 0.05, 2.18, k < 0 ? -5.2 : 4.52], [x + 0.05, 2.76, k < 0 ? -5.12 : 4.6], {cut: 0.015, grid: 0.4}); }
  for (const z of [-2.15, 1.55]) strip(B, [-6.7, 2.88, z], [-0.2, 2.88, z], {w: 0.05, h: 0.035, power: 34, body: WOOD});
  for (const [x, z] of [[-3.78, -0.3]]) { // a round lamp of paper in the middle
    pendant(B, [x, 2.42, z], 2.9, {r: 0.3, shade: 'linen', power: 70});
  }
  // The window: a deep sill with a cushion and a plant.
  facing(B, [-7, 0, -0.3], -90, () => { B.box(WOOD, [-1.05, 0.02, 0], [1.05, 0.44, 0.42], {cut: 0.014, grid: 0.28}); B.cushion('blanket', [0, 0.49, 0.22], [2.0, 0.13, 0.4], 0, {p: 10, n: 28, rows: 5}); B.cushion('linen', [-0.78, 0.68, 0.17], [0.42, 0.36, 0.15], 0, {p: 4, n: 16, pitch: -12}); B.cushion(['cloth', {color: [.05, .13, .14]}], [0.72, 0.68, 0.18], [0.4, 0.34, 0.15], 0, {p: 4, n: 16, pitch: -10}); });
  plant(B, [-6.72, 1.3, 0.62], {h: 0.38, n: 14, r: 0.07, pot: 'linen', seed: 8});
  // A runner along the aisle.
  B.label('rug', [-3.4, UP + 0.006, -0.35], {yaw: 90, pitch: -90}, 1.35, 5.2, {rough: 0.98, px: 150, draw: rug});
  B.label('ТИШИНА\nС 22 ДО 6', [0.198, 2.05, 1.6], [-1, 0, 0], 0.5, 0.3, {fg: '#e9dfca', bg: '#27302f', weight: 600});
  B.label('map', [0.198, 1.72, 3.1], [-1, 0, 0], 1.3, 0.92, {draw: PICTURES.map, rough: 0.55});
  clock(B, [0.19, 2.42, -0.4 - 1.6], 90);
}

/** Over the first berth, where the player opens his eyes: a moon, a ship, a ring and a dome on threads, left by somebody's child; it turns slowly. */
function mobile(B, c) {
  B.part('mobile', {near: 16, grid: 0.3, spin: {c, axis: 'y', v: 0.21}});
  const [x, y, z] = c, line = (a, b) => B.tube('linen', a, b, 0.0012, {n: 4, caps: false});
  line([x, y, z], [x, 2.9, z]); B.ball('brass', [x, y, z], 0.011, {n: 10, rows: 6});
  B.tube(WOOD, [x - 0.27, y + 0.012, z], [x + 0.27, y - 0.012, z], 0.0062, {n: 7}); B.tube(WOOD, [x, y - 0.006, z - 0.22], [x, y - 0.018, z + 0.22], 0.0062, {n: 7});
  const hang = (dx, dz, len, fn, yaw = 0) => { const p = [x + dx, y - len, z + dz]; line([x + dx, y, z + dz], p); B.at(p, yaw, fn); };
  hang(-0.26, 0, 0.20, () => { // the moon, with its seas
    B.ball(['concrete', {tint: 1.5, rough: 0.9}], [0, -0.062, 0], 0.062, {n: 22, rows: 14});
    for (const [a, e, r] of [[0.4, 0.3, 0.021], [1.5, -0.5, 0.027], [2.7, 0.2, 0.018], [3.9, -0.35, 0.024], [5.1, 0.45, 0.02], [0.9, -0.9, 0.022], [4.4, -1.0, 0.017]]) { const n = [Math.cos(e) * Math.sin(a), Math.sin(e), Math.cos(e) * Math.cos(a)]; B.ball(['concrete', {tint: 0.8, rough: 0.95}], [n[0] * 0.0465, -0.062 + n[1] * 0.0465, n[2] * 0.0465], r, {n: 12, rows: 8}); }
  });
  hang(0.26, 0, 0.27, () => { // a small ship of tin
    B.tube(['orange', {}], [-0.055, -0.02, 0], [0.04, -0.02, 0], 0.021, {n: 14}); B.tube(['white', {}], [0.04, -0.02, 0], [0.1, -0.024, 0], 0.021, {n: 14, r2: 0.004}); B.box(['white', {}], [-0.05, -0.024, -0.075], [0.005, -0.019, 0.075], {cut: 0.001}); for (const k of [-1, 1]) B.tube('dark', [-0.065, -0.022, k * 0.07], [0.0, -0.022, k * 0.07], 0.0095, {n: 10});
    B.box(['orange', {}], [-0.055, 0, -0.002], [-0.02, 0.026, 0.002], {cut: 0.001}); B.box('dark', [0.03, -0.012, -0.012], [0.058, 0.001, 0.012], {cut: 0.004}); B.tube(['amber', {glow: 2}], [-0.058, -0.02, 0], [-0.0555, -0.02, 0], 0.013, {n: 12});
  }, 24);
  hang(0, 0.21, 0.13, () => { // a ring on spokes: the station
    const N = 28, ring = Array.from({length: N + 1}, (_, i) => [Math.sin(i / N * 6.2832) * 0.075, -0.05, Math.cos(i / N * 6.2832) * 0.075]); B.sweep(['teal', {tint: 2.4}], ring, 0.011, {n: 9, caps: false}); for (let i = 0; i < 3; i++) { const a = i * 1.0472; B.tube('brass', [Math.sin(a) * 0.07, -0.05, Math.cos(a) * 0.07], [-Math.sin(a) * 0.07, -0.05, -Math.cos(a) * 0.07], 0.0028, {n: 6}); } B.ball('brass', [0, -0.05, 0], 0.016, {n: 12, rows: 8}); line([0, 0, 0], [0, -0.035, 0]);
  });
  hang(0, -0.21, 0.235, () => { // the dome with its lights
    for (let k = 0; k < 4; k++) B.sweep('brass', Array.from({length: 13}, (_, i) => { const a = i / 12 * Math.PI, t = k * Math.PI / 4; return [Math.cos(a) * Math.cos(t) * 0.062, -0.055 + Math.sin(a) * 0.055, Math.cos(a) * Math.sin(t) * 0.062]; }), 0.0022, {n: 5, caps: false}); B.sweep('brass', Array.from({length: 25}, (_, i) => [Math.sin(i * 0.2618) * 0.051, -0.024, Math.cos(i * 0.2618) * 0.051]), 0.0018, {n: 5, caps: false}); B.tube(['wood', {tint: 1.4}], [0, -0.066, 0], [0, -0.055, 0], 0.067, {n: 22}); for (const [a, q, h] of [[0.3, 0.03, 0.02], [2.0, 0.028, 0.028], [3.6, 0.033, 0.016], [5.0, 0.02, 0.034]]) B.box(['warm', {glow: 1.6}], [Math.sin(a) * q - 0.007, -0.055, Math.cos(a) * q - 0.007], [Math.sin(a) * q + 0.007, -0.055 + h, Math.cos(a) * q + 0.007], {cut: 0.001});
  });
}

function item(B, k, p, seed) {
  if (k === 'mug') return mug(B, p, [['orange', {tint: 0.9}], 'white', 'teal'][seed % 3], seed * 50);
  if (k === 'photo') { B.at(p, 14 - (seed % 3) * 14, () => { B.box('wood', [-0.06, 0, -0.008], [0.06, 0.16, 0.008], {cut: 0.003}); B.label('ph' + seed, [0, 0.08, 0.0085], [0, 0, 1], 0.1, 0.135, {draw: PICTURES.family, px: 700}); }); return; }
  if (k === 'jar') { B.tube(['leaf', {rough: 0.2}], p, [p[0], p[1] + 0.09, p[2]], 0.035, {n: 12}); B.tube('brass', [p[0], p[1] + 0.09, p[2]], [p[0], p[1] + 0.105, p[2]], 0.036, {n: 12}); return; }
  for (let i = 0; i < 3; i++) B.box([['orange', 'teal', 'linen', 'blanket'][(seed + i) % 4], {tint: 0.8}], [p[0] - 0.08 + i * 0.004, p[1] + i * 0.027, p[2] - 0.055], [p[0] + 0.08 - i * 0.008, p[1] + i * 0.027 + 0.025, p[2] + 0.06], {cut: 0.002});
}

function clock(B, p, yaw) {
  facing(B, p, yaw, () => { B.at([0, 0, 0], 0, () => { B.tube('brass', [0, 0, 0], [0, 0, 0.03], 0.17, {n: 28}); }); B.label('clock', [0, 0, 0.031], [0, 0, 1], 0.3, 0.3, {px: 700, draw: (g, w, h) => { g.translate(w / 2, h / 2); g.fillStyle = '#efe6d2'; g.beginPath(); g.arc(0, 0, w * 0.49, 0, 7); g.fill(); g.strokeStyle = '#2a2622'; for (let i = 0; i < 12; i++) { g.save(); g.rotate(i * Math.PI / 6); g.lineWidth = i % 3 ? w * 0.012 : w * 0.025; g.beginPath(); g.moveTo(0, -w * 0.44); g.lineTo(0, -w * 0.37); g.stroke(); g.restore(); } g.lineCap = 'round'; g.lineWidth = w * 0.03; g.beginPath(); g.moveTo(0, 0); g.lineTo(-w * 0.12, -w * 0.21); g.stroke(); g.lineWidth = w * 0.02; g.beginPath(); g.moveTo(0, 0); g.lineTo(w * 0.29, -w * 0.17); g.stroke(); g.fillStyle = '#c2571a'; g.beginPath(); g.arc(0, 0, w * 0.03, 0, 7); g.fill(); }}); });
}

// ---------- the common room ----------

function common(B, P, S, R) {
  // The table under its lamp.
  const T = P.spots.find((s) => s.kind === 'table');
  table(B, T, {top: ['wood', {tint: 0.95}]});
  for (const s of P.spots.filter((q) => q.kind === 'seat')) chair(B, s.pos, s.yaw, {mat: ['wood', {tint: 0.72}]});
  pendant(B, [4.2, 1.98, -1.6], 2.9, {r: 0.3, shade: ['orange', {tint: 0.9}], power: 230});
  B.halo([4.2, 1.9, -1.6], WARM, 0.8, {k: 0.35});
  // The kitchen along the window: a counter, a sink, a hob with a kettle, a rail with pans.
  B.box('dark', [2.0, 0, -5.12], [6.25, 0.1, -4.62], {cut: 0});
  for (let i = 0; i < 5; i++) { const x0 = 2.0 + i * 0.85; B.box(['teal', {tint: 1.2}], [x0 + 0.01, 0.1, -5.18], [x0 + 0.84, 0.86, -4.57], {cut: 0.012, grid: 0.3}); B.box('brass', [x0 + 0.28, 0.76, -4.57], [x0 + 0.56, 0.775, -4.545], {cut: 0.004}); }
  B.box(['stone', {tint: 0.8}], [1.96, 0.86, -5.2], [6.29, 0.905, -4.53], {cut: 0.01, grid: 0.22});
  B.box('dark', [2.3, 0.9055, -5.02], [2.95, 0.907, -4.68], {cut: 0}); B.box('steel', [2.33, 0.86, -4.99], [2.92, 0.9072, -4.71], {cut: 0});
  B.pipe('steel', [[2.62, 0.9, -5.07], [2.62, 1.17, -5.07], [2.62, 1.17, -4.9], [2.62, 1.1, -4.88]], 0.012, {n: 9, bend: 0.05});
  B.box('black', [4.9, 0.905, -5.05], [5.5, 0.914, -4.65], {cut: 0.004}); for (const x of [5.05, 5.35]) { B.at([x, 0.9145, -4.85], 0, () => B.lathe(x < 5.1 ? ['heat', {glow: 0.7}] : 'graphite', [0, 0, 0], [[0.085, 0], [0.09, 0.001], [0.001, 0.0012]], {n: 20, two: true})); }
  kettle(B, [5.06, 0.917, -4.86]); B.steam([5.18, 1.05, -4.93], {h: 0.5, r: 0.17, n: 10, k: 0.13});
  B.at([5.36, 0.916, -4.85], 0, () => { B.lathe('graphite', [0, 0, 0], [[0.001, 0.002], [0.1, 0.002], [0.115, 0.02], [0.118, 0.12], [0.112, 0.12], [0.108, 0.02], [0.001, 0.014]], {n: 20}); B.sweep('graphite', [[0.115, 0.1, 0], [0.2, 0.115, 0.02], [0.28, 0.12, 0.04]], 0.01, {n: 7}); });
  for (const [x, m, y] of [[3.3, 'white', 0], [3.42, ['orange', {tint: 0.9}], 40], [3.36, 'teal', 200]]) mug(B, [x, 0.906, -4.95 + (y ? 0.09 : 0)], m, y);
  B.box(['wood', {tint: 1.1}], [3.9, 0.906, -5.0], [4.35, 0.926, -4.72], {cut: 0.004}); B.cushion(['cloth', {color: [.45, .26, .10]}], [4.08, 0.965, -4.87], [0.26, 0.09, 0.12], 8, {p: 3, n: 14, rows: 7}); B.box('steel', [4.25, 0.927, -4.95], [4.27, 0.93, -4.75], {cut: 0});
  // The shelf over it, beside the window, and a lamp below the shelf.
  for (const [a, b] of [[0.98, 2.12], [5.68, 6.62]]) { B.box(['wood', {tint: 0.75}], [a, 1.62, -5.2], [b, 1.65, -4.94], {cut: 0.006, grid: 0.3}); B.box(['wood', {tint: 0.75}], [a, 2.02, -5.2], [b, 2.05, -4.94], {cut: 0.006, grid: 0.3}); B.at([(a + b) / 2, 1.65, -5.2], 0, () => clutter(B, b - a, 0, 0.24, {seed: 31 + a * 7, kinds: ['jar', 'tin', 'jar', 'box'], fill: 0.93})); B.at([(a + b) / 2, 2.05, -5.2], 0, () => clutter(B, b - a, 0, 0.24, {seed: 17 + a * 5, kinds: ['book', 'box', 'tin'], fill: 0.8})); }
  B.lamp('warm', [5.72, 1.606, -5.02], [6.58, 1.614, -4.97], {power: 26, cut: 0});
  B.lamp('warm', [1.02, 1.606, -5.02], [2.08, 1.614, -4.97], {power: 26, cut: 0});
  plant(B, [2.15, 0.906, -4.98], {h: 0.34, n: 16, r: 0.075, pot: 'white', seed: 5});
  // Water, lockers, the shelf of finds.
  const tap = S.hostel_tap; facing(B, [7, 0, -4.3], 90, () => dispenser(B)); void tap;
  P.spots.filter((s) => s.kind === 'locker').forEach((s, i) => facing(B, [s.pos[0], 0.05, 4.6], 0, () => locker(B, {n: i + 1, mat: i ? ['teal', {tint: 1.3}] : 'orange'})));
  // Over the lockers bags and a box.
  B.cushion(['cloth', {color: [.20, .17, .10]}], [4.1, 2.15, 4.3], [0.75, 0.3, 0.38], 4, {p: 3.4, n: 18, rows: 8}); B.box(['linen', {tint: 0.7}], [4.9, 2.0, 4.12], [5.4, 2.26, 4.5], {cut: 0.01}); B.box('dark', [5.12, 2.0, 4.115], [5.17, 2.262, 4.505], {cut: 0});
  const sh = S.hostel_shelf; facing(B, [0.6, 0, 2.7], -90, () => { rack(B, 1.2, 0.4, 0.95, 1.9, {mat: ['wood', {tint: 0.8}]}); B.at([0, 1.5, 0], 0, () => clutter(B, 1.1, 0, 0.36, {seed: 41, kinds: ['book', 'tin', 'book', 'jar'], fill: 0.9})); B.at([0, 0.18, 0], 0, () => { B.box(['linen', {tint: 0.75}], [-0.52, 0, 0.05], [-0.1, 0.3, 0.36], {cut: 0.01}); B.box(['teal', {tint: 1.4}], [0.0, 0, 0.06], [0.5, 0.24, 0.36], {cut: 0.02}); }); }); void sh;
  for (const t of P.terminals) terminal(B, t, {mat: t.kind === 'vend' ? ['orange', {tint: 0.85}] : 'graphite', name: t.id === 'hostel_jobs' ? 'НАРЯДЫ' : 'АВТОМАТ'});
  // Under the east window a bench with cushions; the board of notes beside the terminal.
  facing(B, [7, 0, -0.62], 90, () => { B.box(['wood', {tint: 0.7}], [-1.0, 0.02, 0], [1.0, 0.36, 0.56], {cut: 0.014, grid: 0.3}); B.cushion('blanket', [0, 0.43, 0.29], [1.94, 0.16, 0.54], 0, {p: 10, n: 30, rows: 6}); B.cushion('linen', [-0.7, 0.68, 0.14], [0.44, 0.38, 0.16], 0, {p: 4, n: 16, pitch: -14}); B.cushion(['cloth', {color: [.40, .24, .06]}], [-0.28, 0.67, 0.15], [0.4, 0.34, 0.15], 8, {p: 4, n: 16, pitch: -18}); B.cushion(['cloth', {color: [.05, .13, .14]}], [0.74, 0.68, 0.14], [0.42, 0.36, 0.15], -6, {p: 4, n: 16, pitch: -14}); });
  // The way in: a mat, hooks, the rules, a lamp over the door.
  B.label('mat', [1.9, UP + 0.006, 3.75], {yaw: 0, pitch: -90}, 1.3, 0.8, {rough: 0.98, draw: (g, w, h) => { g.fillStyle = '#26211c'; g.fillRect(0, 0, w, h); g.strokeStyle = '#5b4a35'; g.lineWidth = h * 0.03; g.strokeRect(w * 0.05, h * 0.08, w * 0.9, h * 0.84); g.fillStyle = '#b89d6b'; g.font = `700 ${h * 0.24}px "Segoe UI"`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('ВЫТИРАЙТЕ', w / 2, h * 0.36); g.fillText('ПЫЛЬ', w / 2, h * 0.65); }});
  B.label('rules', [0.602, 1.72, 1.35], [1, 0, 0], 0.62, 0.88, {draw: PICTURES.rules, px: 520, rough: 0.6});
  facing(B, [2.95, 0, 4.6], 0, () => { B.box(DEEP, [-0.2, 1.58, 0], [0.28, 1.7, 0.025], {cut: 0.006}); coat(B, -0.05, 1.64, ['cloth', {color: [.40, .16, .04]}], 21); coat(B, 0.2, 1.64, ['cloth', {color: [.12, .12, .13]}], 5); });
  // The ceiling: ribs, two lines of light, a duct with a grille, a string of small lamps by the window.
  for (const x of [0.66, 2.35, 4.2, 6.05, 6.94]) B.box(['wood', {tint: 1.1}], [x - 0.05, 2.76, -5.2], [x + 0.05, 2.9, 4.6], {cut: 0.02, grid: 0.4});
  for (const x of [1.45, 6.5]) strip(B, [x, 2.88, -4.4], [x, 2.88, 3.8], {w: 0.07, h: 0.04, power: 26});
  strip(B, [3.0, 2.88, 2.4], [5.6, 2.88, 2.4], {w: 0.09, h: 0.04, power: 34});
  // Two ledges with a hidden line of light at the ceiling.
  for (const [x, k, a, b] of [[0.6, 1, -5.1, 4.5], [7, -1, -5.1, 4.1]]) { B.box(['wood', {tint: 1.1}], [x, 2.44, a], [x + k * 0.13, 2.5, b], {cut: 0.008, grid: 0.4}); B.box(['wood', {tint: 1.1}], [x + k * 0.11, 2.5, a], [x + k * 0.13, 2.54, b], {cut: 0.004, grid: 0.4}); B.lamp('warm', [x + k * 0.03, 2.5, a + 0.05], [x + k * 0.08, 2.506, b - 0.05], {dir: [0, 1, 0], power: 40, cut: 0}); }
  B.tube('pale', [2.0, 2.62, 4.32], [7.0, 2.62, 4.32], 0.14, {n: 18, grid: 0.35}); for (const x of [2.6, 4.4, 6.2]) { B.tube('dark', [x - 0.03, 2.62, 4.32], [x + 0.03, 2.62, 4.32], 0.147, {n: 18}); B.box('dark', [x + 0.4, 2.47, 4.2], [x + 0.8, 2.5, 4.42], {cut: 0.006}); }
  const N = 13; cable(B, [2.0, 2.66, -5.12], [6.0, 2.66, -5.12], {sag: 0.12, r: 0.005, n: 20});
  for (let i = 0; i < N; i++) { const t = (i + 0.5) / N, x = 2 + 4 * t, y = 2.66 - 0.12 * 4 * t * (1 - t); B.tube('dark', [x, y - 0.03, -5.12], [x, y, -5.12], 0.008, {n: 6}); B.ball(['warm', {glow: 4}], [x, y - 0.05, -5.12], 0.02, {n: 8, rows: 6}); B.shineAt([x, y - 0.05, -5.1], WARM, 0.05, {r: 0.03}); B.halo([x, y - 0.05, -5.1], WARM, 0.16, {k: 0.5}); }
  bigPlant(B);
  void R; void COLD; void AMBER; void face; void bottle;
}

function kettle(B, p) {
  B.at(p, 30, () => {
    B.lathe(['orange', {rough: 0.25}], [0, 0, 0], [[0.001, 0], [0.085, 0], [0.095, 0.02], [0.09, 0.08], [0.06, 0.125], [0.05, 0.13], [0.045, 0.14], [0.001, 0.15]], {n: 22});
    B.ball('dark', [0, 0.158, 0], 0.012, {n: 8, rows: 6});
    B.sweep(['orange', {rough: 0.25}], [[0.075, 0.05, 0], [0.115, 0.085, 0], [0.135, 0.13, 0]], 0.014, {n: 8});
    B.sweep('dark', [[-0.06, 0.12, 0], [-0.075, 0.19, 0], [0, 0.225, 0], [0.075, 0.19, 0], [0.06, 0.12, 0]], 0.009, {n: 8});
  });
}

/** A tall plant in the corner by the door. */
function bigPlant(B) { plant(B, [6.62, UP, 4.18], {h: 1.45, n: 22, r: 0.2, pot: ['concrete', {tint: 1.2}], seed: 12}); }

// ---------- outside ----------

function outside(B, D, P, S) {
  const [x0, , z0] = D.min, [x1, y1, z1] = D.max;
  // A foot in shadow, corner posts, a cornice: the box stands on something and ends in something.
  // (A frame round the walls: a whole box would lie over the floor of the rooms.)
  const q0 = S.front_door.pos[0]; for (const [a, b] of [[[x0 - 0.06, 0, z0 - 0.06], [x1 + 0.06, 0.12, z0 + 0.02]], [[x0 - 0.06, 0, z1 - 0.02], [q0 - 0.6, 0.12, z1 + 0.06]], [[q0 + 0.6, 0, z1 - 0.02], [x1 + 0.06, 0.12, z1 + 0.06]], [[x0 - 0.06, 0, z0], [x0 + 0.02, 0.12, z1]], [[x1 - 0.02, 0, z0], [x1 + 0.06, 0.12, z1]]]) B.box('dark', a, b, {cut: 0.02, grid: 2});
  for (const x of [x0, x1]) for (const z of [z0, z1]) B.box('wall', [x - 0.12, 0, z - 0.12], [x + 0.12, y1 + 0.12, z + 0.12], {cut: 0.05, grid: 1});
  B.box('dark', [x0 - 0.16, y1, z0 - 0.16], [x1 + 0.16, y1 + 0.1, z0 + 0.22], {cut: 0.03, grid: 1.5}); B.box('dark', [x0 - 0.16, y1, z1 - 0.22], [x1 + 0.16, y1 + 0.1, z1 + 0.16], {cut: 0.03, grid: 1.5});
  B.box('dark', [x0 - 0.16, y1, z0 + 0.22], [x0 + 0.22, y1 + 0.1, z1 - 0.22], {cut: 0.03, grid: 1.5}); B.box('dark', [x1 - 0.22, y1, z0 + 0.22], [x1 + 0.16, y1 + 0.1, z1 - 0.22], {cut: 0.03, grid: 1.5});
  // On the roof: two air machines, a tank, a lying pipe, boxes with green.
  for (const [x, z] of [[-4.6, -2.2], [-2.4, -2.2]]) { B.box('white', [x - 0.8, y1 + 0.18, z - 0.55], [x + 0.8, y1 + 0.95, z + 0.55], {cut: 0.05}); B.box('dark', [x - 0.7, y1 + 0.06, z - 0.45], [x + 0.7, y1 + 0.2, z + 0.45], {cut: 0}); B.at([x, y1 + 0.95, z], 0, () => { B.lathe('dark', [0, 0, 0], [[0.42, 0], [0.42, 0.06], [0.38, 0.06], [0.37, 0.01], [0.001, 0.01]], {n: 22}); for (let i = 0; i < 6; i++) B.obox('steel', [Math.cos(i * 1.047) * 0.19, 0.035, Math.sin(i * 1.047) * 0.19], [0.32, 0.008, 0.09], -i * 60, 0, 18, {cut: 0}); }); }
  B.pipe('pale', [[-1.5, y1 + 0.5, -2.2], [1.2, y1 + 0.5, -2.2], [1.2, y1 + 0.5, 1.0], [1.2, y1 - 0.02, 1.0]], 0.12, {n: 14, bend: 0.3});
  B.tube('white', [3.2, y1 + 0.75, -3.6], [6.0, y1 + 0.75, -3.6], 0.55, {n: 22}); for (const x of [3.8, 5.4]) B.box('dark', [x - 0.08, y1, -4.1], [x + 0.08, y1 + 0.5, -3.1], {cut: 0.02});
  // The front: an awning over the door, its lamps, a bench, planters, the name.
  const d = S.front_door.pos[0];
  B.box('dark', [d - 1.5, 2.72, z1], [d + 1.5, 2.8, z1 + 1.35], {cut: 0.02, grid: 0.5}); B.box('orange', [d - 1.52, 2.66, z1 + 1.33], [d + 1.52, 2.84, z1 + 1.39], {cut: 0.02});
  for (const k of [-1, 1]) B.tube('dark', [d + k * 1.35, 2.74, z1 + 1.2], [d + k * 1.35, 3.6, z1 + 0.02], 0.018, {n: 7});
  B.lamp('warm', [d - 0.9, 2.69, z1 + 0.5], [d + 0.9, 2.722, z1 + 0.62], {power: 60, cut: 0.004});
  B.halo([d, 2.6, z1 + 0.7], WARM, 1.6, {k: 0.3});
  B.box('concrete', [d - 1.3, 0, z1], [d + 1.3, 0.1, z1 + 1.6], {cut: 0.02, grid: 0.4});
  facing(B, [-3, 3.05, z1 + 0.12], 180, () => bigSign(B, 'НОЧЛЕЖКА', 4.2, 0.62, {sub: null, glow: 1.7, fg: '#ffd9a0', accent: 'amber'}));
  B.shineAt([-3, 3.05, z1 + 0.5], AMBER, 0.55, {r: 0.4});
  for (const [x, s] of [[d - 2.05, 4], [d + 2.05, 9]]) { B.box(['concrete', {tint: 1.1}], [x - 0.42, 0, z1 + 0.12], [x + 0.42, 0.5, z1 + 0.62], {cut: 0.03, grid: 0.4}); for (const q of [-0.24, 0, 0.24]) plant(B, [x + q, 0.36, z1 + 0.37], {h: 0.62, n: 12, r: 0.1, seed: s + q * 10, pot: 'dark'}); }
  // A bench under the name with a lamp at each end.
  B.box(['wood', {tint: 0.8}], [-4.7, 0.42, z1 + 0.2], [-1.7, 0.47, z1 + 0.62], {cut: 0.012, grid: 0.4}); for (const x of [-4.4, -2.0]) B.box('dark', [x - 0.04, 0, z1 + 0.24], [x + 0.04, 0.42, z1 + 0.58], {cut: 0.01});
  for (const x of [-5.6, -0.6]) facing(B, [x, 2.35, z1], 180, () => bulkhead(B, {power: 120, halo: 0.9}));
  // The east and west faces: a service pipe, meters, a ladder to the roof.
  B.pipe('steel', [[x1 + 0.08, 0.2, 3.4], [x1 + 0.08, 2.9, 3.4], [x1 + 0.08, 2.9, 1.6]], 0.045, {n: 10}); B.box('dark', [x1, 1.1, 3.0], [x1 + 0.2, 1.8, 3.28], {cut: 0.02});
  for (const z of [-3.62, -3.22]) B.tube('steel', [x0 - 0.18, 0.1, z], [x0 - 0.18, y1 + 0.9, z], 0.02, {n: 7}); for (let y = 0.3; y < y1 + 0.5; y += 0.3) B.tube('steel', [x0 - 0.18, y, -3.62], [x0 - 0.18, y, -3.22], 0.012, {n: 6});
  facing(B, [x1, 2.6, 2.4], -90, () => bulkhead(B, {power: 90, halo: 0.8})); facing(B, [x0, 2.6, 2.2], 90, () => bulkhead(B, {power: 90, halo: 0.8}));
  B.label('МЕСТ НЕТ? ПОДВИНЕМСЯ', [d + 1.02, 1.62, z1 + 0.004], [0, 0, 1], 0.62, 0.4, {fg: '#2b231a', bg: '#e6d8b8', weight: 600, size: 0.2});
  ground(B, -14, -11, 14, 14, [D], 0.9, 0.067);
  B.figures = {hostel_guest: 'mechanic', hostel_keeper: 'woman'}; B.up = UP;
}

// ---------- pictures ----------

const stars = (g, w, h, n) => { let s = 77; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; g.fillStyle = '#e9e2d0'; for (let i = 0; i < n; i++) { const q = r() * 1.6 + 0.4; g.fillRect(r() * w, r() * h, q, q); } };
const PICTURES = {
  dome: (g, w, h) => { const s = g.createLinearGradient(0, 0, 0, h); s.addColorStop(0, '#0b1016'); s.addColorStop(1, '#3a2a1c'); g.fillStyle = s; g.fillRect(0, 0, w, h); stars(g, w, h * 0.5, 60); g.fillStyle = '#c98b4a'; g.beginPath(); g.arc(w * 0.5, h * 0.86, w * 0.3, Math.PI, 0); g.fill(); g.strokeStyle = '#f1d3a0'; g.lineWidth = w * 0.006; for (let i = 1; i < 6; i++) { g.beginPath(); g.ellipse(w * 0.5, h * 0.86, w * 0.3 * (i / 6), w * 0.3, 0, Math.PI, 0); g.stroke(); } g.fillStyle = '#171310'; g.fillRect(0, h * 0.86, w, h); },
  ring: (g, w, h) => { g.fillStyle = '#101820'; g.fillRect(0, 0, w, h); stars(g, w, h, 70); g.fillStyle = '#d8a25a'; g.beginPath(); g.arc(w * 0.62, h * 0.5, h * 0.27, 0, 7); g.fill(); g.fillStyle = 'rgba(16,24,32,.55)'; g.beginPath(); g.arc(w * 0.69, h * 0.45, h * 0.27, 0, 7); g.fill(); g.strokeStyle = '#e9cf9f'; g.lineWidth = h * 0.022; g.beginPath(); g.ellipse(w * 0.62, h * 0.5, h * 0.52, h * 0.1, -0.3, 0, 7); g.stroke(); },
  peaks: (g, w, h) => { const s = g.createLinearGradient(0, 0, 0, h); s.addColorStop(0, '#22404a'); s.addColorStop(1, '#d9b27c'); g.fillStyle = s; g.fillRect(0, 0, w, h); [['#48606a', 0.42, 5], ['#2e424b', 0.58, 7], ['#16232a', 0.76, 9]].forEach(([c, y, n], k) => { g.fillStyle = c; g.beginPath(); g.moveTo(0, h); for (let i = 0; i <= n; i++) g.lineTo(w * i / n, h * (y + 0.13 * Math.sin(i * 2.3 + k * 2) * (i % 2 ? 1 : -0.6))); g.lineTo(w, h); g.fill(); }); g.fillStyle = '#f5e3bd'; g.beginPath(); g.arc(w * 0.74, h * 0.25, h * 0.09, 0, 7); g.fill(); },
  ship: (g, w, h) => { g.fillStyle = '#c05a22'; g.fillRect(0, 0, w, h); g.fillStyle = '#e9b46a'; g.beginPath(); g.arc(w * 0.5, h * 1.05, h * 0.62, 0, 7); g.fill(); g.fillStyle = '#1d1a18'; g.beginPath(); g.moveTo(w * 0.2, h * 0.58); g.lineTo(w * 0.72, h * 0.32); g.lineTo(w * 0.8, h * 0.36); g.lineTo(w * 0.56, h * 0.6); g.lineTo(w * 0.42, h * 0.76); g.lineTo(w * 0.44, h * 0.6); g.fill(); g.fillStyle = '#f7e6c4'; g.font = `800 ${h * 0.14}px "Segoe UI"`; g.fillText('ВЕГА — 9 ДНЕЙ', w * 0.06, h * 0.17); },
  family: (g, w, h) => { g.fillStyle = '#e8dcc2'; g.fillRect(0, 0, w, h); g.fillStyle = '#7d9aa3'; g.fillRect(w * 0.08, h * 0.06, w * 0.84, h * 0.74); g.fillStyle = '#3b2b22'; for (const [x, y, r] of [[0.36, 0.42, 0.1], [0.62, 0.38, 0.11], [0.5, 0.58, 0.075]]) { g.beginPath(); g.arc(w * x, h * y, w * r, 0, 7); g.fill(); g.beginPath(); g.ellipse(w * x, h * (y + 0.27), w * r * 1.7, h * 0.19, 0, Math.PI, 0); g.fill(); } g.fillStyle = '#e8dcc2'; g.fillRect(0, h * 0.8, w, h); },
  rules: (g, w, h) => { g.fillStyle = '#ece2cb'; g.fillRect(0, 0, w, h); g.fillStyle = '#c2571a'; g.fillRect(0, 0, w, h * 0.17); g.fillStyle = '#fff3dc'; g.font = `800 ${h * 0.075}px "Segoe UI"`; g.textBaseline = 'middle'; g.fillText('ПРАВИЛА ДОМА', w * 0.08, h * 0.09); g.fillStyle = '#2a2420'; g.font = `600 ${h * 0.046}px "Segoe UI"`; ['1. Скафандр сушим в шлюзе.', '2. Чайник — общий, кружки —', '    свои.', '3. Койка оплачена до полудня.', '4. Долги пишем на стене.', '5. Кто храпит, спит у окна.', '6. Уходя, проверь баллон.'].forEach((t, i) => g.fillText(t, w * 0.08, h * (0.25 + i * 0.085))); g.fillStyle = '#7a6a52'; g.font = `italic 600 ${h * 0.05}px "Segoe UI"`; g.fillText('Баба Лёля', w * 0.55, h * 0.92); },
  map: (g, w, h) => { g.fillStyle = '#e4d6b6'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(120,96,60,.35)'; g.lineWidth = h * 0.004; for (let k = 0; k < 7; k++) for (const [cx, cy] of [[0.25, 0.3], [0.7, 0.62], [0.55, 0.2]]) { g.beginPath(); for (let i = 0; i <= 40; i++) { const a = i / 40 * Math.PI * 2, r = (0.05 + k * 0.035) * (1 + 0.18 * Math.sin(a * 3 + k + cx * 9)); g.lineTo(w * (cx + Math.cos(a) * r), h * (cy + Math.sin(a) * r * 1.3)); } g.stroke(); } const N = [[0.48, 0.52, 'Шлюз'], [0.3, 0.42, 'Узел'], [0.2, 0.68, 'Лёд-1'], [0.62, 0.34, 'Завод'], [0.76, 0.5, 'Кордон'], [0.7, 0.78, 'Семь ветров'], [0.36, 0.84, 'Колесо'], [0.88, 0.2, 'Маяк']]; g.strokeStyle = '#b5521c'; g.lineWidth = h * 0.012; g.beginPath(); for (const [i, j] of [[0, 1], [1, 2], [1, 3], [0, 4], [0, 5], [0, 6], [3, 7]]) { g.moveTo(w * N[i][0], h * N[i][1]); g.quadraticCurveTo(w * (N[i][0] + N[j][0]) / 2 + h * 0.04, h * (N[i][1] + N[j][1]) / 2 - h * 0.03, w * N[j][0], h * N[j][1]); } g.stroke(); for (const [x, y, t] of N) { g.fillStyle = '#2a2420'; g.beginPath(); g.arc(w * x, h * y, h * 0.018, 0, 7); g.fill(); g.font = `600 ${h * 0.045}px "Segoe UI"`; g.fillText(t, w * x + h * 0.03, h * y - h * 0.02); } g.strokeStyle = '#5a4630'; g.lineWidth = h * 0.02; g.strokeRect(h * 0.01, h * 0.01, w - h * 0.02, h - h * 0.02); g.fillStyle = '#5a4630'; g.font = `800 ${h * 0.06}px "Segoe UI"`; g.fillText('РАЙОН', w * 0.04, h * 0.12); },
};
function rug(g, w, h) {
  g.fillStyle = '#5a2416'; g.fillRect(0, 0, w, h);
  g.strokeStyle = '#d9a35c'; g.lineWidth = w * 0.02; g.strokeRect(w * 0.06, w * 0.06, w * 0.88, h - w * 0.12); g.strokeStyle = '#1e4a4c'; g.lineWidth = w * 0.045; g.strokeRect(w * 0.115, w * 0.115, w * 0.77, h - w * 0.23);
  const n = 9; for (let i = 0; i < n; i++) { const y = w * 0.24 + (h - w * 0.48) * (i + 0.5) / n, r = (h - w * 0.48) / n * 0.47; g.fillStyle = i % 2 ? '#1e4a4c' : '#d9a35c'; g.beginPath(); g.moveTo(w / 2, y - r); g.lineTo(w * 0.77, y); g.lineTo(w / 2, y + r); g.lineTo(w * 0.23, y); g.fill(); g.fillStyle = i % 2 ? '#d9a35c' : '#5a2416'; g.beginPath(); g.moveTo(w / 2, y - r * 0.55); g.lineTo(w * 0.635, y); g.lineTo(w / 2, y + r * 0.55); g.lineTo(w * 0.365, y); g.fill(); }
  g.fillStyle = 'rgba(0,0,0,.10)'; for (let y = 0; y < h; y += 3) g.fillRect(0, y, w, 1);
}
