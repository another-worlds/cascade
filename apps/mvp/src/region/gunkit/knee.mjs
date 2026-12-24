// On one knee over what stands on the ground: the eyes go down to it and stay
// there while the hands work, a step brings them back to where the feet stand
// (as at a box in forge/repair.mjs). The body does not move.
import {dist, clamp, qYawPitch} from '../../game/math.mjs';
import {eyeOf} from '../../body.mjs';

const PI = Math.PI, ease = (k) => k * k * (3 - 2 * k), lerp = (a, b, k) => a + (b - a) * k;
const wrap = (a) => a - 2 * PI * Math.round(a / (2 * PI));

export function createKnee(R) {
  const {g} = R;
  let K = null, stand = null;
  return {
    get on() { return !!K; },
    /** The eyes are down and still. */
    get ready() { return !!K && !K.out && K.k >= 1; },
    get moving() { return !!K && (K.out || K.k < 1); },
    id: () => K?.id ?? null,
    /** Where the eyes are down, of the frame. */
    get home() { return K?.to ?? null; },
    /** Down to the eye point `at`, looking at `aim` (system points); false when it cannot be. */
    down(id, at, aim) {
      if (K || g.pose || g.anim || g.seated) return false;
      const F = g.frame, from = eyeOf(g.body), to = F.toLocal(at), a = F.toLocal(aim), feet = g.body.pos[1];
      to[1] = clamp(to[1], feet + 0.68, from[1]);
      if (dist(from, to) > 2.8) return false;
      const yaw = Math.atan2(to[0] - a[0], to[2] - a[2]), tip = Math.atan2(a[1] - to[1], Math.hypot(a[0] - to[0], a[2] - to[2]));
      stand = from[1] - feet;
      g.body.vel = [0, 0, 0]; g.lean = null;
      g.head = {yaw: 0, pitch: g.body.pitch};
      g.pose = {kind: 'kneel', eye: from.slice(), q: qYawPitch(g.body.yaw, 0), limits: {yaw: 1.35, up: 0.95, down: 1.3}};
      K = {id, pose: g.pose, from, to, k: 0, s: 0.42 + 0.2 * dist(from, to), yaw: g.body.yaw, turn: wrap(yaw - g.body.yaw), tip: tip - g.body.pitch, out: false};
      R.sfx('rustle', {gain: 0.35});
      return true;
    },
    up() {
      if (!K || K.out) return;
      const p = g.body.pos;
      Object.assign(K, {out: true, from: K.pose.eye.slice(), to: [p[0], p[1] + (g.body.crouch ? 1.1 : stand ?? 1.66), p[2]], k: 0, s: 0.48, turn: 0, tip: 0});
      R.sfx('rustle', {gain: 0.3});
    },
    step(dt) {
      if (!K) return;
      const p = K.pose;
      if (g.pose !== p) { K = null; return; }
      if (K.k >= 1) return;
      const e0 = ease(K.k); K.k = Math.min(1, K.k + dt / K.s);
      const e = ease(K.k);
      for (let i = 0; i < 3; i++) p.eye[i] = lerp(K.from[i], K.to[i], e);
      K.yaw += K.turn * (e - e0); p.q = qYawPitch(K.yaw, 0);
      g.head.pitch = clamp(g.head.pitch + K.tip * (e - e0), -1.4, 1.3);
      if (K.k < 1 || !K.out) return;
      g.body.yaw = K.yaw + g.head.yaw; g.body.pitch = clamp(g.head.pitch, -1.4, 1.4);
      g.head = {yaw: 0, pitch: 0}; g.pose = null; K = null;
      R.sfx('step', {surface: 'dust', gain: 0.3, k: 0.4});
    },
  };
}
