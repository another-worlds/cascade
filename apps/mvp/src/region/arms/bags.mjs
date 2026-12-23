// What a long weapon travels in when it is not on the body (ADR 0090): a soft
// backpack as long as a shotgun, a flat hard case for one or two, a deep crate
// for five; and the multitool as a thing that lies on a table. The case and the
// crate open with F as the hand box does (hands/box.mjs), the backpack with I
// (hands/pack.mjs). Signs are shapes: a weapon's outline says what it is for.
import * as THREE from 'three';
import {addThing, Kit, P, bbox, cyl, lathe, tube, extr} from '../things.mjs';
import {addHold} from '../hands/rig.mjs';
import {ROOMS} from '../tare/things.mjs';

const PI = Math.PI;
/** A weapon from its side, a metre long, the muzzle to −x. */
const GUN = [[-0.5, 0.022], [-0.5, 0.046], [-0.31, 0.046], [-0.31, 0.074], [-0.03, 0.074], [0, 0.102], [0.1, 0.102], [0.12, 0.074], [0.27, 0.07], [0.5, 0.05], [0.5, -0.1], [0.43, -0.1], [0.31, -0.022],
  [0.17, -0.026], [0.14, -0.165], [0.06, -0.165], [0.075, -0.03], [-0.02, -0.03], [-0.055, -0.175], [-0.145, -0.15], [-0.11, -0.02], [-0.31, -0.02], [-0.31, 0.022]];
const gun = (k, s, paint, tr) => k.add(extr(GUN.map(([x, y]) => [x * s, y * s]), 0.003, 0.0004), paint, tr);
/** A plan with cut corners: width, depth, the cut. */
const cut = (w, d, c) => [[-w / 2 + c, -d / 2], [w / 2 - c, -d / 2], [w / 2, -d / 2 + c], [w / 2, d / 2 - c], [w / 2 - c, d / 2], [-w / 2 + c, d / 2], [-w / 2, d / 2 - c], [-w / 2, -d / 2 + c]];
/** A plate of that plan, `h` thick, its middle at y. */
const plate = (k, w, d, c, h, y, paint, {b = 0.003, z = 0, hole = null} = {}) => k.add(extr(cut(w, d, c), h, b, hole ? [cut(...hole)] : []), paint, {p: [0, y, z], r: [PI / 2, 0, 0]});

/**
 * A long box: walls and a floor with cut corners, foam within. `h` is the
 * height of the walls, `t` their thickness; the lid is a kit of its own, its
 * hinge at the far edge.
 */
function longBox(k, lid, {w, d, h, t, c, lidH, out, dark, foam, floor}) {
  plate(k, w - 0.012, d - 0.012, c, 0.018, 0.013, dark);
  plate(k, w, d, c, h - 0.012, 0.012 + (h - 0.012) / 2, out, {b: 0.005, hole: [w - 2 * t, d - 2 * t, c * 0.55]});
  plate(k, w - 2 * t + 0.004, d - 2 * t + 0.004, c * 0.55, 0.006, floor - 0.003, foam, {b: 0.001});
  // Ridges of the foam on the walls, a seal on the edge.
  for (const s of [-1, 1]) for (let i = 0; i < 15; i++) k.add(bbox(0.022, h - floor - 0.012, 0.007, 0.003), foam, {p: [(i - 7) * (w - 2 * t - 0.16) / 14, floor + (h - floor) / 2 - 0.004, s * (d / 2 - t - 0.001)]});
  plate(k, w - 0.018, d - 0.018, c * 0.9, 0.005, h + 0.0005, P.rubber, {b: 0.001, hole: [w - 2 * t + 0.006, d - 2 * t + 0.006, c * 0.55]});
  // The lid and what is pressed into it.
  plate(lid, w + 0.004, d + 0.004, c, lidH, 0.004 + lidH / 2, out, {b: 0.008, z: d / 2});
  plate(lid, w - 2 * t - 0.006, d - 2 * t - 0.006, c * 0.55, 0.005, 0.0005, foam, {b: 0.001, z: d / 2});
  for (const s of [-1, 0, 1]) lid.add(bbox(w * 0.62, 0.007, 0.026, 0.003), dark, {p: [0, 0.005 + lidH, d / 2 + s * d * 0.29]});
}
/** A handle over the lid: a bar along z on two feet. */
function bar(k, x, y, z, len, paint) {
  k.add(cyl(0.0105, len, 0.003, 16), P.rubber, {p: [x, y, z - len / 2], r: [PI / 2, 0, 0]});
  for (const s of [-1, 1]) { k.add(bbox(0.018, 0.038, 0.016, 0.004), paint, {p: [x, y - 0.014, z + s * (len / 2 + 0.002)]}); k.add(bbox(0.034, 0.006, 0.03, 0.002), paint, {p: [x, y - 0.031, z + s * (len / 2 + 0.002)]}); }
}
/** A latch on the front side: a plate, a lever, its two pins. */
function latch(k, x, y, z) {
  k.add(bbox(0.05, 0.056, 0.009, 0.003), P.steel, {p: [x, y, z + 0.0035]}); k.add(bbox(0.034, 0.034, 0.010, 0.003), P.orange, {p: [x, y - 0.006, z + 0.011]});
  for (const s of [-1, 1]) k.add(cyl(0.0045, 0.052, 0.001, 12), P.dark, {p: [x - 0.026, y + s * 0.02, z + 0.008], r: [0, 0, -PI / 2]});
}
/** A lock's face: a dark plate with a light. */
const eye = (k, x, y, z, paint) => { k.add(bbox(0.075, 0.034, 0.006, 0.002), P.dark, {p: [x, y, z + 0.002]}); k.add(bbox(0.046, 0.006, 0.003, 0.001), paint, {p: [x, y + 0.006, z + 0.0062]}); };

// ---------- the flat case: one long weapon, or two on each other
const CASE = {w: 1.30, d: 0.40, h: 0.112, t: 0.03, c: 0.055, lidH: 0.046, floor: 0.026};
ROOMS.guncase = {w: CASE.w - 2 * CASE.t, d: CASE.d - 2 * CASE.t, floor: CASE.floor, edge: CASE.h, turn: 1.72, lid: CASE.d, back: -CASE.d / 2};
addThing('guncase', (k) => {
  const {w, d, h, lidH} = CASE, C = {c: 0x343b42, r: 0.52, m: 0.05}, D = {c: 0x20252a, r: 0.6}, F = {c: 0x15181b, r: 0.96}, lid = new Kit();
  longBox(k, lid, {...CASE, out: C, dark: D, foam: F});
  for (const x of [-1, 1]) for (const z of [-1, 1]) k.add(bbox(0.05, h - 0.006, 0.05, 0.01), D, {p: [x * (w / 2 - 0.05), h / 2, z * (d / 2 - 0.022)]});
  for (const s of [-1, 1]) { k.add(bbox(w * 0.5, 0.012, 0.007, 0.002), D, {p: [0, 0.036, s * (d / 2 + 0.001)]}); k.add(bbox(0.007, 0.05, d - 0.17, 0.002), D, {p: [s * (w / 2 + 0.001), h / 2, 0]}); }
  for (const x of [-0.46, -0.17, 0.17, 0.46]) latch(k, x, h - 0.012, d / 2);
  eye(k, 0, 0.068, d / 2, P.cyan);
  for (const x of [-0.24, 0.24]) bar(lid, x, 0.006 + lidH + 0.032, d / 2, 0.12, D);
  gun(lid, 0.34, {c: 0xd8dde1, r: 0.6}, {p: [0, 0.0145 + lidH, d / 2 + 0.052], r: [-PI / 2, 0, 0]});
  for (const s of [-1, 1]) lid.add(bbox(0.05, 0.004, d - 0.13, 0.001), P.orange, {p: [s * 0.53, 0.0055 + lidH, d / 2]});
  return {size: [w, h + lidH + 0.055, d + 0.03], handles: {x: 0.24, y: h + 0.006 + lidH + 0.032}, lid: {geo: lid.merge(), p: [0, h, -d / 2]}};
});
addHold('guncase', {type: 'two'});

// ---------- the crate: five of them and what goes with them
const CRATE = {w: 1.38, d: 0.52, h: 0.31, t: 0.045, c: 0.075, lidH: 0.062, floor: 0.034};
ROOMS.guncrate = {w: CRATE.w - 2 * CRATE.t, d: CRATE.d - 2 * CRATE.t, floor: CRATE.floor, edge: CRATE.h, turn: 1.68, lid: CRATE.d, back: -CRATE.d / 2, deep: true};
addThing('guncrate', (k) => {
  const {w, d, h, lidH} = CRATE, C = {c: 0x55605a, r: 0.6, m: 0.04}, D = {c: 0x2a302d, r: 0.62}, F = {c: 0x17191b, r: 0.96}, L = {c: 0xdfe3df, r: 0.6}, lid = new Kit();
  longBox(k, lid, {...CRATE, out: C, dark: D, foam: F});
  // Two runners, guards at the corners, a frame on each side.
  for (const x of [-0.42, 0.42]) k.add(bbox(0.1, 0.014, d - 0.03, 0.004), P.rubber, {p: [x, 0.007, 0]});
  for (const x of [-1, 1]) for (const z of [-1, 1]) k.add(bbox(0.05, h - 0.02, 0.106, 0.012), D, {p: [x * (w / 2 - 0.0375), h / 2 + 0.004, z * (d / 2 - 0.0375)], r: [0, x * z * PI / 4, 0]});
  for (const s of [-1, 1]) {
    for (const x of [-0.29, 0.29]) k.add(bbox(0.03, h - 0.05, 0.014, 0.004), D, {p: [x, h / 2 + 0.004, s * (d / 2 + 0.002)]});
    k.add(bbox(0.55, 0.022, 0.012, 0.004), D, {p: [0, 0.052, s * (d / 2 + 0.002)]});
    gun(k, 0.44, L, {p: [0, h * 0.53, s * (d / 2 + 0.002)], r: [0, s < 0 ? PI : 0, 0]});
    k.add(bbox(0.016, 0.075, 0.2, 0.004), D, {p: [s * (w / 2 + 0.002), h * 0.55, 0]}); k.add(bbox(0.01, 0.03, 0.14, 0.004), P.orange, {p: [s * (w / 2 + 0.009), h * 0.55, 0]});
  }
  for (const x of [-0.46, 0.46]) latch(k, x, h - 0.016, d / 2);
  eye(k, 0.4, 0.115, d / 2, P.amber);
  for (const x of [-0.27, 0.27]) bar(lid, x, 0.006 + lidH + 0.032, d / 2, 0.13, D);
  for (const s of [-1, 1]) lid.add(bbox(0.09, 0.005, d - 0.2, 0.0015), P.orange, {p: [s * 0.55, 0.0065 + lidH, d / 2]});
  return {size: [w + 0.02, h + lidH + 0.055, d + 0.03], handles: {x: 0.27, y: h + 0.006 + lidH + 0.032}, lid: {geo: lid.merge(), p: [0, h, -d / 2]}};
});
addHold('guncrate', {type: 'two'});

// ---------- the backpack for a long weapon, standing
addThing('gunpack', (k) => {
  const F = {c: 0x3d4750, r: 0.93}, D = {c: 0x2c343b, r: 0.93}, S = P.strap;
  k.add(bbox(0.31, 1.02, 0.12, 0.045), F, {p: [0, 0.535, 0]});
  k.add(bbox(0.325, 0.12, 0.145, 0.04), D, {p: [0, 1.055, 0.003]});
  k.add(bbox(0.325, 0.075, 0.14, 0.022), P.rubber, {p: [0, 0.0375, 0.002]});
  // The stiff back, a long pocket and a short one before it.
  k.add(bbox(0.25, 0.9, 0.014, 0.006), P.graph, {p: [0, 0.55, -0.062]});
  k.add(bbox(0.215, 0.44, 0.05, 0.02), D, {p: [0, 0.31, 0.072]}); k.add(bbox(0.19, 0.19, 0.04, 0.016), D, {p: [0, 0.76, 0.066]});
  k.add(bbox(0.2, 0.012, 0.006, 0.002), P.steel, {p: [0, 0.505, 0.0975]}); k.add(bbox(0.17, 0.010, 0.006, 0.002), P.steel, {p: [0, 0.835, 0.0855]});
  // Three straps draw it together.
  for (const y of [0.2, 0.6, 0.93]) {
    k.add(bbox(0.335, 0.03, 0.148, 0.012), S, {p: [0, y, 0.003]});
    if (y !== 0.2) k.add(bbox(0.04, 0.036, 0.012, 0.004), P.orange, {p: [0.085, y, 0.082]});
  }
  for (let i = 0; i < 4; i++) k.add(bbox(0.17, 0.014, 0.004, 0.0015), S, {p: [0, 0.225 + i * 0.06, 0.0985]});
  gun(k, 0.15, {c: 0xd8dde1, r: 0.6}, {p: [0, 0.745, 0.0878]});
  for (const s of [-1, 1]) {
    k.add(tube([[s * 0.075, 0.98, -0.066], [s * 0.095, 0.94, -0.115], [s * 0.115, 0.74, -0.125], [s * 0.125, 0.52, -0.078]], 0.014, 20, 9), S);
    k.add(bbox(0.018, 0.024, 0.018, 0.004), P.steel, {p: [s * 0.118, 0.63, -0.108]});
    k.add(bbox(0.02, 0.5, 0.07, 0.008), D, {p: [s * 0.162, 0.4, 0.0]});
  }
  k.add(tube([[-0.055, 1.105, -0.03], [-0.038, 1.128, -0.03], [0.038, 1.128, -0.03], [0.055, 1.105, -0.03]], 0.0095, 16, 9), S);
  return {size: [0.34, 1.138, 0.235]};
});
addHold('gunpack', {type: 'grip', R: 0.0105, p: [0, 1.126, -0.03], r: [0, PI / 2, 0]});

// ---------- the multitool: the shape of the working one (models/make_items.py), on its side
/** An outline of its side view (z, y), pulled across by `w`. */
const side = (k, pts, w, paint, b = 0.002) => k.add(extr(pts, w, b), paint, {r: [0, -PI / 2, 0]});
const along = (k, z0, z1, r0, r1, paint, x = 0, y = 0.004, seg = 24) => k.add(lathe([[0, 0], [r0, 0], [r1, z0 - z1], [0, z0 - z1]], seg), paint, {p: [x, y, z0], r: [-PI / 2, 0, 0]});
addThing('multitool', (k) => {
  side(k, [[0.120, -0.020], [0.125, 0.016], [0.095, 0.030], [-0.105, 0.030], [-0.125, 0.018], [-0.125, -0.020], [-0.030, -0.032], [0.060, -0.032]], 0.046, P.graph, 0.005);
  side(k, [[0.112, 0.008], [0.092, 0.036], [-0.055, 0.040], [-0.092, 0.026], [-0.092, 0.002]], 0.060, P.white, 0.007);
  side(k, [[0.004, -0.028], [0.052, -0.028], [0.084, -0.128], [0.076, -0.142], [0.036, -0.142], [0.026, -0.128]], 0.034, P.graph, 0.007);
  k.add(bbox(0.040, 0.012, 0.048, 0.004), P.orange, {p: [0, -0.146, 0.056], r: [-0.31, 0, 0]});
  side(k, [[-0.012, -0.030], [-0.004, -0.056], [-0.009, -0.058], [-0.021, -0.030]], 0.011, P.orange, 0.001);
  side(k, [[0.024, -0.074], [0.024, -0.069], [-0.044, -0.069], [-0.060, -0.030], [-0.065, -0.030], [-0.050, -0.074]], 0.012, P.graph, 0.001);
  for (const s of [-1, 1]) {
    k.add(bbox(0.003, 0.010, 0.095, 0.001), P.orange, {p: [s * 0.0302, 0.016, 0.020]});
    for (let i = 0; i < 4; i++) k.add(bbox(0.003, 0.016, 0.005, 0.0008), P.dark, {p: [s * 0.030, 0.014, -0.045 - i * 0.011], r: [0.35, 0, 0]});
  }
  // The screen toward the eye, the emitter with its coil, three jaws.
  k.add(bbox(0.052, 0.012, 0.060, 0.004), P.dark, {p: [0, 0.046, 0.078], r: [0.42, 0, 0]}); k.add(bbox(0.042, 0.003, 0.046, 0.001), P.screen, {p: [0, 0.0525, 0.080], r: [0.42, 0, 0]});
  k.add(bbox(0.022, 0.010, 0.070, 0.003), P.dark, {p: [0, 0.049, 0]});
  along(k, -0.120, -0.140, 0.030, 0.033, P.steel); along(k, -0.138, -0.176, 0.021, 0.021, P.cyan);
  for (let i = 0; i < 4; i++) along(k, -0.141 - i * 0.0095, -0.1458 - i * 0.0095, 0.030, 0.030, P.dark);
  along(k, -0.176, -0.190, 0.032, 0.027, P.white); along(k, -0.189, -0.196, 0.0175, 0.0165, P.cyan);
  for (let i = 0; i < 3; i++) {
    const a = 2 * PI * i / 3 + PI / 2, c = Math.cos(a), s = Math.sin(a);
    k.add(tube([[c * 0.029, 0.004 + s * 0.029, -0.178], [c * 0.036, 0.004 + s * 0.036, -0.206], [c * 0.024, 0.004 + s * 0.024, -0.232]], 0.0055, 10, 9), P.graph);
  }
  // On its left side as the weapons lie: the emitter to −x, its top to +z.
  k.all({p: [0, 0.050, 0.053]}).all({r: [0, 0, PI / 2], p: [0, 0.0368, 0]}).all({r: [0, PI / 2, 0]});
  return {size: [0.357, 0.073, 0.22]};
});
const V = (x, y, z) => new THREE.Vector3(x, y, z);
addHold('multitool', {type: 'grip', R: 0.021, p: [0.108, 0.0368, -0.035], b: [V(0, 0, 1), V(0, 1, 0), V(-1, 0, 0)], tool: true});
