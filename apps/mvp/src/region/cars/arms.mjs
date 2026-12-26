// The player's own hands on a vehicle's yoke and on its gun. The arms are the
// ones he has everywhere (hands/rig.mjs); a grip of the seat is where a hand
// rests when nothing else has it: one hand goes to a switch or to a bottle, the
// other stays on the yoke, and then the first one comes back. The model names the
// grips (vehicle-models.mjs → `grips`: where the middle of each handle is now,
// which way its top looks, how thick it is), the fingers close round it by
// geometry.
//
//   const arms = createSeatHands(() => R.hands?.rig, () => R.devices.wrist?.open);
//   arms.hold(model.grips[seat id] ?? null, dt)   each frame before the rig is
//     placed; null: the hands let go and sink out of the view. The second
//     function says when his hands are at something else (the wristband).
import * as THREE from 'three';
import {grip, PALM_Y} from '../hands/rig.mjs';

/** Along the hand, m: from the wrist to where a bar lies across the palm. */
const ACROSS = 0.066;
const ease = (x) => x * x * (3 - 2 * x), V = (...a) => new THREE.Vector3(...a);

export function createSeatHands(rigOf, away = () => false) {
  const P = V(), S = V(), Q = new THREE.Quaternion(), inv = new THREE.Quaternion();
  // Left, right: the wrist and its turn in the camera's frame, the shoulder, the elbow's side.
  const at = [-1, 1].map((side) => ({w: V(), q: new THREE.Quaternion(), k: 0, pose: null, s: V(0.19 * side, -0.27, 0.07), pole: V(0.55 * side, -1, 0.25)}));
  let G = null, k = 0;
  function seat(side) {
    const i = side > 0 ? 1 : 0, g = G?.[i], b = at[i];
    if (!g || k <= 0) return null;
    g.o.updateWorldMatrix(true, false);
    g.o.matrixWorld.decompose(P, Q, S);
    // The scene stands round the eyes: only turned, it is the camera's frame.
    inv.copy(rigOf().camQ).invert();
    b.w.set(0, g.r - PALM_Y, ACROSS).applyQuaternion(Q).add(P).applyQuaternion(inv);
    b.q.copy(Q).premultiply(inv);
    b.k = ease(k); b.pose = grip(g.r);
    return b;
  }
  return {
    get on() { return k > 0; },
    hold(grips, dt) {
      const rig = rigOf();
      if (!rig) return;
      // A still picture (dt = 0) shows the end of the way, not its first moment.
      if (!dt) dt = 1;
      if (grips && !away()) { G = grips; k = Math.min(1, k + dt / 0.5); rig.seat = seat; return; }
      k = Math.max(0, k - dt / 0.28);
      if (!k && rig.seat === seat) { rig.seat = null; G = null; }
    },
  };
}
