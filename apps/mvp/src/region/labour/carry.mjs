// What the work's own things look like when they lie or are carried: the hand
// drill, a cluster of crystals, a blank for the press, a cassette of
// seedlings. Built with the kit of things.mjs (one mesh a thing) and given to
// it and to the arms by `addThing` and `addHold`, so the same thing goes from
// the shelf into the hand and onto the machine without a change of its look.
import * as THREE from 'three';
import {P, bbox, cyl, ring, lathe, tube, addThing} from '../things.mjs';
import {addHold, PALM_Y, V} from '../hands/rig.mjs';
import {rng} from './kit.mjs';
import {pieceGeometry} from './vein.mjs';

const PI = Math.PI;

// ---------------------------------------------------------------- the drill «БР-4»

/** The tool's own frame (drill.mjs): −z forward, origin at the top of the rear grip. */
const GRIP = {c: [0, -0.052, 0.02], tilt: 0.24, R: 0.0185}, SIDE = {c: [-0.135, 0.05, -0.235], R: 0.0175};
/** The gauge's stand on the tool. */
export const POD = {p: [-0.018, 0.182, 0.0], r: [-0.36, -0.3, 0.02], s: 0.84};
/** How the tool lies: on its right side, the bit to −x; origin at the middle of its underside. */
const LIE = new THREE.Matrix4().makeBasis(V(0, -1, 0), V(0, 0, -1), V(1, 0, 0)).setPosition(0.265, 0.062, 0.08);

addThing('drill', (k) => {
  const back = [-PI / 2, 0, 0]; // what stands along y lies along −z
  k.add(bbox(0.092, 0.108, 0.17, 0.018), P.white, {p: [0, 0.05, -0.02]});
  k.add(bbox(0.074, 0.03, 0.12, 0.01), P.white, {p: [0, 0.112, -0.03]});
  k.add(bbox(0.0935, 0.003, 0.14, 0.001), P.dark, {p: [0, 0.066, -0.02]});
  k.add(cyl(0.0485, 0.19, 0.004, 36), P.graph, {p: [0, 0.05, -0.1], r: back});
  for (let i = 0; i < 7; i++) k.add(ring(0.047, 0.0522, 0.0035, 0.001, 36), P.dark, {p: [0, 0.05, -0.133 - i * 0.0195], r: back});
  k.add(cyl(0.0555, 0.034, 0.005, 36), P.white, {p: [0, 0.05, -0.285], r: back});
  k.add(ring(0.05, 0.0585, 0.007, 0.002, 36), P.orange, {p: [0, 0.05, -0.318], r: back});
  k.add(lathe([[0, 0], [0.05, 0], [0.037, 0.05], [0.031, 0.053], [0.027, 0.1], [0, 0.1]], 32), P.graph, {p: [0, 0.05, -0.32], r: back});
  // The bar run in, the head with its spiral.
  k.add(cyl(0.0205, 0.03, 0.002, 24), P.steel, {p: [0, 0.05, -0.41], r: back});
  k.add(cyl(0.0115, 0.13, 0.002, 16), P.steel, {p: [0, 0.05, -0.436], r: back});
  const turn = []; for (let i = 0; i <= 72; i++) { const s = i / 72, a = s * PI * 2 * 3.2, q = 0.026 - 0.007 * s; turn.push([Math.cos(a) * q, 0.05 + Math.sin(a) * q, -0.447 - s * 0.118]); }
  k.add(tube(turn, 0.0042, 150, 6), P.steel);
  k.add(lathe([[0, 0], [0.014, 0], [0, 0.03]], 6), P.brass, {p: [0, 0.05, -0.565], r: back});
  // The battery, the grip with its guard and trigger, the side handle.
  k.add(bbox(0.07, 0.058, 0.128, 0.012), P.graph, {p: [0, -0.028, -0.115]});
  k.add(bbox(0.0715, 0.006, 0.05, 0.002), P.orange, {p: [0, -0.028, -0.115]});
  k.add(bbox(0.034, 0.112, 0.046, 0.013), P.rubber, {p: GRIP.c, r: [GRIP.tilt, 0, 0]});
  k.add(bbox(0.012, 0.026, 0.012, 0.003), P.orange, {p: [0, -0.024, -0.012], r: [0.2, 0, 0]});
  k.add(tube([[0, 0, -0.045], [0, -0.05, -0.05], [0, -0.09, -0.02], [0, -0.1, 0.012]], 0.0042, 20, 7), P.graph);
  k.add(cyl(SIDE.R, 0.105, 0.004, 22), P.rubber, {p: [-0.0825, 0.05, -0.235], r: [0, 0, PI / 2]});
  k.add(cyl(0.011, 0.05, 0.001, 16), P.graph, {p: [-0.04, 0.05, -0.235], r: [0, 0, PI / 2]});
  k.add(cyl(0.0195, 0.008, 0.002, 22), P.orange, {p: [-0.186, 0.05, -0.235], r: [0, 0, PI / 2]});
  // The gauge: a dark glass with a line of light.
  const q = POD.s, at = (x, y, z) => new THREE.Vector3(x * q, y * q, z * q).applyEuler(new THREE.Euler(...POD.r)).add(V(...POD.p)).toArray();
  k.add(bbox(0.214 * q, 0.142 * q, 0.016, 0.006), P.graph, {p: at(0, 0, -0.01), r: POD.r});
  k.add(bbox(0.222 * q, 0.012, 0.02, 0.004), P.white, {p: at(0, 0.071, -0.009), r: POD.r});
  k.add(bbox(0.2 * q, 0.128 * q, 0.002, 0.0008), P.screen, {p: at(0, 0, 0), r: POD.r});
  k.add(bbox(0.09, 0.005, 0.0016, 0.0005), P.cyan, {p: at(-0.03, -0.045, 0.002), r: POD.r});
  for (const [x, a] of [[-0.045, 0.1], [0.03, -0.1]]) k.add(bbox(0.012, 0.09, 0.014, 0.004), P.graph, {p: [x, 0.142, -0.02], r: [-0.25, 0, a]});
  for (const g of k.list) g.applyMatrix4(LIE);
  return {size: [0.66, 0.255, 0.375]};
});

/** The wrist of each hand in the tool's own frame: the right on the grip, the left on the side handle. */
const wristAt = (c, x, y, z, Rb) => {
  const m = new THREE.Matrix4().makeBasis(x, y, z), fist = V(0, PALM_Y - Rb, -0.066).applyMatrix4(m);
  return m.setPosition(c[0] - fist.x, c[1] - fist.y, c[2] - fist.z);
};
const axis = V(0, Math.cos(GRIP.tilt), Math.sin(GRIP.tilt));
const hx = axis.clone().negate(), hy = V(1, 0, 0), hz = new THREE.Vector3().crossVectors(hx, hy);
const lz = V(-0.1, -0.55, 0.83).normalize(), ly = V(0, 0.83, 0.55); ly.addScaledVector(lz, -ly.dot(lz)).normalize();
export const TOOL_HANDS = {
  right: wristAt(GRIP.c, hx, hy, hz, GRIP.R), left: wristAt(SIDE.c, new THREE.Vector3().crossVectors(ly, lz), ly, lz, SIDE.R),
  Rr: GRIP.R, Rl: SIDE.R,
};
/** Where the tool is when it only is in the hands (the camera's frame). */
export const TOOL_REST = {p: V(0.205, -0.235, -0.33), q: new THREE.Quaternion().setFromEuler(new THREE.Euler(0.1, 0.13, 0.05))};
{
  const w = V(), q = new THREE.Quaternion(), s = V();
  new THREE.Matrix4().compose(TOOL_REST.p, TOOL_REST.q, V(1, 1, 1)).multiply(TOOL_HANDS.right).decompose(w, q, s);
  // The thing's axes in the hand's frame: the tool's own, turned as it lies.
  const inHand = (t) => V(t.dot(hx), t.dot(hy), t.dot(hz)), c = V(...GRIP.c).applyMatrix4(LIE);
  addHold('drill', {type: 'grip', R: GRIP.R, p: c.toArray(), b: [inHand(V(0, 0, 1)), inHand(V(-1, 0, 0)), inHand(V(0, -1, 0))], tool: true, rest: {w: w.toArray(), q}});
}

// ---------------------------------------------------------------- a piece of ore, crystals, a blank, a cassette of seedlings

/** What the drill broke off: cut faces of fresh ore, a crust of the wall on some. */
addThing('chunk', (k, d, key) => {
  const [, good, vr] = key.split(':'), p = pieceGeometry(good, Number(vr) * 97 + 13, [0.106, 0.08, 0.094]), g = k.add(p.geo, {});
  g.setAttribute('color', p.col); g.setAttribute('aM', p.am);
  return {size: [0.2, 0.15, 0.18]};
});

addThing('crystal', (k, d, key) => {
  const rnd = rng(key.length * 7 + 5);
  k.add(new THREE.IcosahedronGeometry(0.05, 1), {c: 0x4a4253, r: 0.85}, {p: [0, 0.026, 0], s: [1, 0.55, 0.9]});
  for (let i = 0; i < 11; i++) {
    const h = i ? 0.055 + rnd() * 0.055 : 0.13, r = i ? 0.01 + rnd() * 0.008 : 0.02, a = i * 2.4, lean = i ? 0.45 + rnd() * 0.75 : 0.08;
    const pt = [Math.cos(a) * 0.018, 0.028, Math.sin(a) * 0.018];
    k.add(lathe([[0, 0], [r * 0.85, 0], [r, h * 0.8], [0, h * 0.8 + r * 1.7]], 6), {c: i % 3 ? 0xa66cf0 : 0xc59bff, r: 0.1, g: 0.32}, {p: pt, r: [Math.sin(a) * lean, 0, -Math.cos(a) * lean]});
  }
  return {size: [0.17, 0.165, 0.17]};
});
addHold('crystal', {type: 'palm', p: [0, 0.004, 0], drop: 0.01});

/** The blank of the press: 25 × 16,5 cm, a strip of copper on it. */
export const BLANK = {w: 0.25, h: 0.012, d: 0.165};
addThing('blank', (k) => {
  k.add(bbox(BLANK.w, BLANK.h, BLANK.d, 0.0025), {c: 0xaeb7bf, r: 0.3, m: 0.88}, {p: [0, BLANK.h / 2, 0]});
  k.add(bbox(BLANK.w - 0.002, 0.0016, 0.024, 0.0006), P.copper, {p: [0, BLANK.h + 0.0002, 0.05]});
  // The line to be laid on the cross of the laser, punched marks in the corners.
  k.add(bbox(0.0032, 0.0008, 0.15, 0.0003), P.dark, {p: [0, BLANK.h + 0.0002, 0]});
  for (const x of [-1, 1]) for (const z of [-1, 1]) k.add(ring(0.003, 0.006, 0.001, 0.0003, 14), P.dark, {p: [x * 0.112, BLANK.h, z * 0.07]});
  return {size: [BLANK.w, BLANK.h + 0.002, BLANK.d]};
});
addHold('blank', {type: 'palm', p: [0, 0, 0], yaw: 0.5});

/** The cassette: 50 × 32 cm, 24 cells, a sprout in each. */
export const TRAY = {w: 0.5, h: 0.055, d: 0.32};
addThing('seedtray', (k) => {
  const B = {c: 0x24292e, r: 0.62}, W = TRAY.w, D = TRAY.d, rnd = rng(11), soil = {c: 0x3b2a1e, r: 0.98};
  k.add(bbox(W, 0.008, D, 0.003), B, {p: [0, 0.004, 0]});
  for (const s of [-1, 1]) {
    k.add(bbox(0.01, 0.052, D, 0.003), B, {p: [s * (W / 2 - 0.004), 0.027, 0], r: [0, 0, s * -0.08]}); k.add(bbox(W, 0.052, 0.01, 0.003), B, {p: [0, 0.027, s * (D / 2 - 0.004)], r: [s * 0.08, 0, 0]});
    k.add(bbox(W + 0.024, 0.006, 0.02, 0.002), B, {p: [0, 0.053, s * (D / 2 + 0.002)]}); k.add(bbox(0.02, 0.006, D + 0.02, 0.002), B, {p: [s * (W / 2 + 0.002), 0.053, 0]});
  }
  k.add(bbox(0.09, 0.02, 0.0022, 0.0006), P.green, {p: [0, 0.03, D / 2 + 0.0035], r: [0.08, 0, 0]});
  const c = new THREE.Color();
  for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) {
    const x = (i - 2.5) * 0.078, z = (j - 1.5) * 0.072, h = 0.032 + rnd() * 0.022, ox = x + (rnd() - 0.5) * 0.01, oz = z + (rnd() - 0.5) * 0.01, turn = rnd() * 6;
    k.add(cyl(0.026, 0.044, 0.003, 12), soil, {p: [x, 0.008, z]});
    k.add(cyl(0.0018, h, 0.0004, 5), {c: 0xa7d86a, r: 0.7}, {p: [ox, 0.052, oz]});
    for (let q = 0; q < 4; q++) {
      const s = q < 2 ? 1.15 : 0.82, a = turn + q * PI / 2 + (q > 1 ? 0.75 : 0), y = 0.052 + h * (q < 2 ? 0.84 : 1), g = new THREE.SphereGeometry(0.0108 * s, 7, 5);
      g.scale(1.3, 0.2, 0.72); g.translate(0.0125 * s, 0, 0); g.rotateZ(0.3 + rnd() * 0.35); g.rotateY(a);
      c.set(q % 2 ? 0x57b045 : 0x74c653).multiplyScalar(0.85 + rnd() * 0.3);
      k.add(g, {c: c.getHex(), r: 0.6}, {p: [ox, y, oz]});
    }
  }
  // The water between the plugs: the planting post fills it, the hands carry it.
  const water = {geo: new THREE.BoxGeometry(W - 0.024, 0.047, D - 0.024).translate(0, 0.0325, 0), y0: 0.009, y1: 0.056, r: 0.1, ml: 2300};
  return {size: [W + 0.02, 0.112, D + 0.02], water};
});
addHold('seedtray', {type: 'two'});
