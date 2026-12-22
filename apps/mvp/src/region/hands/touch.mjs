// Where a hand must be to hold a thing that stands somewhere: for a take, a
// put, a filling at the tap. Everything is in the camera's frame (rig.mjs).
import * as THREE from 'three';
import {gripMatrix, holdOf, grip, handQ, mirrorQ, POSES, PALM_Y} from './rig.mjs'; // used only inside functions: rig.mjs imports this file too
import {thingHandles, thingSize} from '../things.mjs';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const X = V(), Y = V(), Z = V(), A = V(), B = V(), C = V(), m1 = new THREE.Matrix4(), m2 = new THREE.Matrix4(), g1 = new THREE.Matrix4();

/** A turn that brings hand-frame `a` to `u` and hand-frame `b` as near as it can to `d`. */
function align(a, b, u, d, out) {
  A.copy(a).normalize(); B.copy(b).addScaledVector(A, -b.dot(A)).normalize(); C.crossVectors(A, B);
  m1.makeBasis(A, B, C);
  X.copy(u).normalize(); Y.copy(d).addScaledVector(X, -d.dot(X));
  if (Y.lengthSq() < 1e-6) Y.set(0, 0, -1).addScaledVector(X, X.z);
  Y.normalize(); Z.crossVectors(X, Y);
  m2.makeBasis(X, Y, Z);
  return out.setFromRotationMatrix(m2.multiply(m1.transpose()));
}

/**
 * How a thing stands by itself in front of the hand: its turn (camera frame)
 * when it is upright (`u` — the way up) and the hand that holds it points
 * along `d`. Things on the palm and boxes look at the player.
 */
export function natural(kind, d, u, out = new THREE.Quaternion()) {
  if (holdOf(kind).type !== 'grip') return align(V(0, 1, 0), V(0, 0, -1), u, d, out);
  const G = gripMatrix(kind, g1), h = new THREE.Quaternion(), q = new THREE.Quaternion().setFromRotationMatrix(G);
  align(V(0, 1, 0).applyQuaternion(q), V(0, 0, -1), u, d, h);
  return out.copy(h).multiply(q);
}

/** The size of a fist for a thing taken from above. */
const clawR = (kind, data) => { const [w, h, d] = thingSize(kind, data); void h; return clamp(Math.min(w, d) * 0.42, 0.012, 0.046); };

/** The wrist and the fingers of the hand (side 1 right, −1 left) that holds a thing standing by matrix `M` (camera frame). */
export function touchOf(kind, data, M, side = 1, own = false) {
  const h = holdOf(kind), p = V(), q = new THREE.Quaternion(), s = V();
  if (h.type === 'two') {
    // The palms at both sides, the fingers forward, a little down, round the lower edge.
    const [w, hh] = thingSize(kind, data), H = thingHandles(kind, data);
    const y = H ? H.y : hh * 0.62, x = (H ? H.x + 0.010 : w / 2) * side;
    M.decompose(p, q, s);
    const at = V(x, y, 0.02).applyMatrix4(M);
    const hq = handQ([-0.05 * side, -0.25, -0.97], [0.96 * side, 0.25, 0]).premultiply(q);
    const f = V(0.018 * side, PALM_Y - 0.010, -0.066).applyQuaternion(hq);
    return {w: at.sub(f), q: hq, pose: H ? grip(0.0115) : POSES.box};
  }
  if (h.type === 'grip' && side > 0 && !own) {
    const m = M.clone().multiply(gripMatrix(kind, new THREE.Matrix4()).invert());
    m.decompose(p, q, s);
    return {w: p, q, pose: grip(h.R)};
  }
  // From above, the fingers over its far side (or by the left hand).
  const [, hh] = thingSize(kind, data), R = clawR(kind, data);
  M.decompose(p, q, s);
  const at = V(0, Math.max(hh - 0.012, hh * 0.55), 0).applyMatrix4(M);
  const hq = handQ([-0.12 * side, -0.62, -0.78], [0.10 * side, 0.78, -0.62]).premultiply(q);
  const f = V(0, PALM_Y - R, -0.066).applyQuaternion(hq);
  return {w: at.sub(f), q: hq, pose: grip(R)};
}

/** The point of a thing where the fingers close, in its own frame. */
export function gripAt(kind, data) {
  const h = holdOf(kind), [, hh] = thingSize(kind, data);
  if (h.type === 'grip') return h.p;
  return [0, hh * 0.6, 0];
}
export {mirrorQ};
