// How the new weapons lie and are held, and the three things one throws: a
// smoke canister (pale, a blue band), a fragmentation grenade (round, notched,
// an orange band) and a flash (dark, pierced, a white band). A long weapon is
// drawn by its passport (forge/parts.mjs); this only says where its zero is
// when it lies on its side, hangs on a rack or sits in the fist.
import * as THREE from 'three';
import {addThing, dressThing, nameCell, P, cyl, ring, tube, lathe, bbox} from '../things.mjs';
import {addHold, gripMatrix} from '../hands/rig.mjs';
import {solid, lit, once} from '../forge/kit.mjs';
import {wholeOf} from '../forge/parts.mjs';
import {dressOdd} from '../gunkit/things.mjs';

const PI = Math.PI, V = (x, y, z) => new THREE.Vector3(x, y, z);
const mat = (r, p) => new THREE.Matrix4().compose(V(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), V(1, 1, 1));
/** The long weapons of this part; the carbine stays where it was (work/fight.mjs). */
export const LONG = ['shotgun', 'smg', 'rifle'];
/** What is thrown, and the colour of its band. */
export const THROWN = {smoke: 0x7fc4ff, frag: 0xe8752a, stun: 0xf4f7fa};
/** Half of a weapon's thickness and its box, as it lies; what each one really takes by its parts, folded or not, is in gunkit/things.mjs. */
const LIES = {shotgun: {h: 0.0365, size: [1.08, 0.08, 0.24]}, smg: {h: 0.031, size: [0.75, 0.066, 0.24]}, rifle: {h: 0.031, size: [1.2, 0.07, 0.27]}};
/** From a weapon's axes (the muzzle along −z, up is y) to how the thing lies: on its left side, the muzzle to −x. */
export const LIE = Object.fromEntries(LONG.map((k) => [k, mat([0, PI / 2, 0], [0, 0, 0]).multiply(mat([0, 0, PI / 2], [0.02, LIES[k].h, 0.06])).multiply(mat([0, 0, 0], [0, -0.024, 0.03]))]));
/** The same for the two that were here before (forge/sidearm.mjs). */
export const LIE_OLD = {
  pistol: mat([0, PI / 2, 0], [0, 0, 0]).multiply(mat([0, 0, -PI / 2], [-0.03, 0.0145, 0])).multiply(mat([0, 0, 0], [0, -0.028, 0.026])),
  carbine: mat([0, PI / 2, 0], [0, 0, 0]).multiply(mat([0, 0, PI / 2], [0.02, 0.0255, 0.06])).multiply(mat([0, 0, 0], [0, -0.024, 0.03])),
};

// ---- the body of a throwable: `r` its radius, turned and painted
const cap = (k, y, r) => {
  // The fuse: a steel neck, a lever down the side, a ring with its pin.
  k.add(cyl(r * 0.5, 0.012, 0.0015, 20), P.steel, {p: [0, y, 0]}); k.add(cyl(r * 0.36, 0.013, 0.002, 18), P.dark, {p: [0, y + 0.011, 0]});
  k.add(bbox(0.013, 0.004, r + 0.012, 0.0014), P.steel, {p: [0, y + 0.021, r * 0.5 - 0.004]});
  k.add(bbox(0.013, y * 0.62, 0.0032, 0.0012), P.steel, {p: [0, y * 0.7 + 0.005, r + 0.0075], r: [0.035, 0, 0]});
  k.add(tube([[-0.006, y + 0.012, 0], [-0.02, y + 0.012, 0], [-0.03, y + 0.006, 0]], 0.0013, 10, 6), P.brass);
  k.add(new THREE.TorusGeometry(0.0115, 0.0013, 8, 26), P.brass, {p: [-0.032, y - 0.005, 0], r: [0, 0.3, 0]});
};
addThing('smoke', (k) => {
  k.add(lathe([[0, 0], [0.025, 0], [0.0285, 0.0035], [0.0285, 0.112], [0.025, 0.118], [0.016, 0.122], [0, 0.122]], 32), P.white);
  for (const y of [0.012, 0.1]) k.add(ring(0.0278, 0.0296, 0.006, 0.001, 32), P.slate, {p: [0, y, 0]});
  k.wrap(nameCell('ДЫМ', '26 секунд', '#2f7fc4'), 0.0288, 0.036, 0.074, 0.72); k.add(ring(0.0278, 0.0293, 0.011, 0.001, 32), P.blue, {p: [0, 0.08, 0]});
  for (let i = 0; i < 6; i++) { const a = i / 6 * 2 * PI + 0.3; k.add(cyl(0.0035, 0.0016, 0.0004, 12), P.dark, {p: [Math.cos(a) * 0.019, 0.1205, Math.sin(a) * 0.019]}); }
  cap(k, 0.12, 0.0285);
  return {size: [0.07, 0.148, 0.064]};
});
addThing('frag', (k) => {
  k.add(lathe([[0, 0], [0.018, 0], [0.028, 0.008], [0.0335, 0.024], [0.0345, 0.042], [0.0325, 0.06], [0.026, 0.074], [0.017, 0.082], [0, 0.082]], 36), {c: 0x565f4c, r: 0.62});
  // Notches by which it comes apart.
  for (const [y, r] of [[0.018, 0.0318], [0.032, 0.0345], [0.056, 0.0336], [0.068, 0.0296]]) k.add(new THREE.TorusGeometry(r, 0.0011, 6, 36), P.dark, {p: [0, y, 0], r: [PI / 2, 0, 0]});
  for (let i = 0; i < 12; i++) { const a = i / 12 * 2 * PI; k.add(tube([[Math.cos(a) * 0.0284, 0.009, Math.sin(a) * 0.0284], [Math.cos(a) * 0.0347, 0.036, Math.sin(a) * 0.0347], [Math.cos(a) * 0.0332, 0.058, Math.sin(a) * 0.0332], [Math.cos(a) * 0.026, 0.074, Math.sin(a) * 0.026]], 0.0009, 10, 5), P.dark); }
  k.add(ring(0.0325, 0.0356, 0.009, 0.001, 36), P.orange, {p: [0, 0.0395, 0]});
  cap(k, 0.08, 0.034);
  return {size: [0.076, 0.108, 0.076]};
});
addThing('stun', (k) => {
  k.add(lathe([[0, 0], [0.022, 0], [0.0255, 0.003], [0.0255, 0.014], [0.0225, 0.017], [0.0225, 0.088], [0.0255, 0.091], [0.0255, 0.104], [0.021, 0.108], [0, 0.108]], 32), P.graph);
  // Windows that the light comes out of.
  for (let j = 0; j < 3; j++) for (let i = 0; i < 6; i++) { const a = (i + (j % 2) / 2) / 6 * 2 * PI; k.add(cyl(0.0052, 0.0012, 0.0003, 14), {c: 0xdfe9ff, r: 0.3, g: 0.35}, {p: [Math.cos(a) * 0.0219, 0.032 + j * 0.0205, Math.sin(a) * 0.0219], r: [0, -a, -PI / 2]}); }
  k.add(ring(0.0248, 0.0262, 0.006, 0.001, 32), P.white, {p: [0, 0.0055, 0]}); k.add(ring(0.0248, 0.0262, 0.006, 0.001, 32), P.white, {p: [0, 0.0945, 0]});
  cap(k, 0.106, 0.0255);
  return {size: [0.07, 0.134, 0.06]};
});
// A long weapon without a passport is never drawn; the size is what counts.
for (const kind of LONG) addThing(kind, (k) => { k.add(bbox(LIES[kind].size[0], 0.05, 0.09, 0.008), P.graph, {p: [0, 0.03, 0]}); return {size: LIES[kind].size}; });

addHold('smoke', {type: 'grip', R: 0.029, p: [0, 0.066, 0]});
addHold('frag', {type: 'grip', R: 0.034, p: [0, 0.046, 0]});
addHold('stun', {type: 'grip', R: 0.0255, p: [0, 0.058, 0]});
for (const kind of LONG) {
  const g = V(0, -0.072, 0.058).applyMatrix4(LIE[kind]);
  addHold(kind, {type: 'grip', R: 0.022, p: [g.x, g.y, g.z], b: [V(0, 0, 1), V(0, 1, 0), V(-1, 0, 0)], tool: true});
}
/** A weapon's own axes in the frame of the fist that holds it, and back. */
export const inFist = (kind) => gripMatrix(kind, new THREE.Matrix4()).multiply(LIE[kind]);

/** A made weapon keeps its own look on a shelf, on a rack and in the hand. */
export function dressLong(data) {
  const dress = (group, d) => {
    if (dressOdd(group, d)) return;
    const geo = d.module?.type && wholeOf(data, d.module), u = group.userData.thing;
    if (!geo || !u?.body) return;
    u.body.geometry = once(`lie:${d.kind}:${geo.uuid}`, () => { const x = geo.clone().applyMatrix4(LIE[d.kind]); x.computeBoundingBox(); x.computeBoundingSphere(); return x; });
    u.solid = solid(); u.hi = lit(); u.body.material = u.solid;
  };
  for (const k of LONG) dressThing(k, dress);
}
