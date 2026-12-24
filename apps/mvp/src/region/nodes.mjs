// The mechanisms of broken units (ADR 0093): which one a machine has, where
// it stands on a vehicle and how it is put there. Each kind is a module of
// its own in nodes/: what it looks like and how its pieces go. The order of
// the motions, their times and what they need is in the core
// (crates/cascade-core/data/mvp-nodes.json, `R.data.forge.nodes`); the hands
// that work them are in forge/repair.mjs.
import {THREE, Build, DEG, clamp} from './nodes/common.mjs';
import battery from './nodes/battery.mjs';
import wheel from './nodes/wheel.mjs';
import motor from './nodes/motor.mjs';
import cooler from './nodes/cooler.mjs';
import computer from './nodes/computer.mjs';
import gun from './nodes/gun.mjs';
import steer from './nodes/steer.mjs';
import tire from './nodes/tire.mjs';

export const KINDS = {battery, wheel, motor, cooler, computer, gun, steer};
/** Work with no instruments and no table (`jobs` of the data): the convoy's wheel at the roadside. */
export const JOBS = {tire};
/** Eyes of a man: on his knee, and standing. */
export const LOW = 0.86, HIGH = 1.64;

/**
 * Where a unit of a vehicle is: {p, yaw, pitch, s} in the vehicle's metres, or
 * null. A wheel's is on its hub: `pivot` is the node that steers.
 */
export function placeOn(nodes, kind, part, pivot) {
  const at = nodes.places[kind];
  if (!at || !part.startsWith('wheel')) return at?.[part] ?? null;
  if (!pivot || !at.wheel) return null;
  const p = pivot.position, a = pivot.rotation.y, side = p.x < 0 ? -1 : 1, d = side * at.wheel.p[0];
  return {p: [p.x + d * Math.cos(a), p.y, p.z - d * Math.sin(a)], yaw: -90 * side + a / DEG, s: at.wheel.s};
}

/** The middle of a wheel, real size. */
export const hubOf = (pivot) => ({p: pivot.position.toArray(), yaw: (pivot.position.x < 0 ? 90 : -90) + pivot.rotation.y / DEG, s: 1});
/** Put it where it belongs: a steered wheel takes its hub along. */
export function stand(root, place) { root.position.set(...place.p); root.rotation.y = place.yaw * DEG + Math.PI; root.updateMatrix(); }
/** A mechanism, ready to be hung on a vehicle's group: {root, def, B, pose, eye, look, s}; `more`: what only this one needs. */
export function makeNode(machine, m, place, more = null) {
  const def = KINDS[machine] ?? JOBS[machine];
  if (!def || !place) return null;
  const s = place.s ?? 1, root = new THREE.Group(), pitch = (place.pitch ?? 0) * DEG;
  root.scale.setScalar(s); root.rotation.set(def.flat ? pitch : -pitch, 0, 0, 'YXZ'); stand(root, place);
  // The eyes kneel or stand before it, as high as a man can hold them, and as
  // far to the tester's side as it takes to see the tester whole: that one is
  // of the same size beside a small mechanism and a large one.
  const T = def.tester, h = place.hang ?? T, side = T && h[0] < 0 ? -1 : 1, flip = T && side * T[0] < 0 ? -1 : 1;
  const over = T ? side * Math.max(0, Math.abs(h[0]) - 0.2 + 0.37 / s - Math.abs(T[0]) - 0.17) : 0;
  const at = ([x, y, z]) => new THREE.Vector3(x * flip + over, y, z).applyMatrix4(root.matrix), eye = at(def.eye), look = at(def.look);
  eye.y = clamp(eye.y, LOW, HIGH);
  const elev = Math.atan2(eye.y - look.y, Math.hypot(eye.x - look.x, eye.z - look.z)) + (def.flat ? 0 : -pitch);
  const B = new Build(machine, m, {elev, yaw: root.rotation.y, ...more}), rig = def.build(B);
  B.root.userData.noCast = true; root.add(B.root);
  return {root, B, def, s, place, eye: eye.toArray(), look: look.toArray(), elev, ...rig};
}
const BACK = new THREE.Matrix4(), SEEN = new THREE.Vector3();
/** Is a point (the vehicle's metres) before the face of a mechanism whose matrix is `mat`: nobody works at it through the body. */
export function faces(mat, flat, p) { SEEN.copy(p).applyMatrix4(BACK.copy(mat).invert()); return (flat ? SEEN.y : SEEN.z) > 0.02; }
/** How many motions a mechanism has, one after another: [{step, i}]. */
export const motionsOf = (node) => node.steps.flatMap((step) => Array.from({length: step.n}, (_, i) => ({step, i})));
