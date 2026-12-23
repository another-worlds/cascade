// The player's own hands on a vehicle's yoke and on its gun. The arms are the
// ones he has everywhere (hands/rig.mjs); here a movement without an end keeps
// both wrists at the grips of the seat. The model names them
// (vehicle-models.mjs → `grips`: where the middle of each handle is now, which
// way its top looks, how thick it is), the fingers close round it by geometry.
//
//   const arms = createSeatHands(() => R.hands?.rig, () => R.devices.wrist?.open);
//   arms.hold(model.grips[seat id] ?? null, dt)   each frame before the rig is
//     placed; null: the hands let go and sink out of the view. The second
//     function says when his hands are at something else (the wristband).
import * as THREE from 'three';
import {grip, PALM_Y, HIDE, mirrorQ} from '../hands/rig.mjs';

/** Along the hand, m: from the wrist to where a bar lies across the palm. */
const ACROSS = 0.066;
const ease = (x) => x * x * (3 - 2 * x);

export function createSeatHands(rigOf, away = () => false) {
  const W = new THREE.Vector3(), P = new THREE.Vector3(), S = new THREE.Vector3(), Q = new THREE.Quaternion(), inv = new THREE.Quaternion();
  // Where each hand comes from (left, right), in the camera's frame.
  const from = [0, 1].map(() => ({w: new THREE.Vector3(), q: new THREE.Quaternion()}));
  const hidden = (i) => { from[i].w.set(HIDE.w[0] * (i ? 1 : -1), HIDE.w[1], HIDE.w[2]); if (i) from[i].q.copy(HIDE.q); else mirrorQ(HIDE.q, from[i].q); };
  let G = null, k = 0, leaving = false;
  const move = {
    both: true, s: 1e9, at: 2,
    // What he carried stays out of sight while he holds the grips.
    thing: () => 'hide',
    frame(arm, _, o) {
      const i = arm.side > 0 ? 1 : 0, g = G?.[i], rig = rigOf();
      if (!g) return null;
      g.o.updateWorldMatrix(true, false);
      g.o.matrixWorld.decompose(P, Q, S);
      // The scene stands round the eyes: only turned, it is the camera's frame.
      inv.copy(rig.camQ).invert();
      W.set(0, g.r - PALM_Y, ACROSS).applyQuaternion(Q).add(P).applyQuaternion(inv);
      Q.premultiply(inv);
      const e = ease(k);
      o.W.lerpVectors(from[i].w, W, e); o.Q.slerpQuaternions(from[i].q, Q, e);
      return {pose: grip(g.r), k: 1, f: k < 1 ? 0.3 : 1};
    },
  };
  return {
    get on() { return k > 0; },
    hold(grips, dt) {
      const rig = rigOf();
      if (!rig) return;
      // A still picture (dt = 0) shows the end of the way, not its first moment.
      if (!dt) dt = 1;
      const mine = rig.cur === move;
      if (grips && !away()) {
        G = grips;
        if (rig.cur && !mine) { k = 0; return; } // another movement has the hands
        if (!mine) { [rig.L, rig.R].forEach((a, i) => { from[i].w.copy(a.w); from[i].q.copy(a.q); }); k = 0; rig.play(move); }
        leaving = false; k = Math.min(1, k + dt / 0.5);
      } else if (mine) {
        if (!leaving) { leaving = true; hidden(0); hidden(1); }
        k -= dt / 0.28;
        if (k <= 0) { k = 0; G = null; rig.stop(); [rig.L, rig.R].forEach((a, i) => { a.w.copy(from[i].w); a.q.copy(from[i].q); }); }
      } else k = 0;
    },
  };
}
