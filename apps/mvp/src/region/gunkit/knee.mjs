// On one knee over what one works at: the eyes go down to it and stay with it
// while the hands work. A step does not end that: W A S D move the body a
// little, slowly and round what stands in the way, and the eyes go with it, so
// that one gets at a thing from another side. One stands up with C or Space,
// or by walking away from it.
import {dist, clamp, qYawPitch} from '../../game/math.mjs';
import {eyeOf, stepBody, BODY} from '../../body.mjs';

const PI = Math.PI, ease = (k) => k * k * (3 - 2 * k), lerp = (a, b, k) => a + (b - a) * k;
const wrap = (a) => a - 2 * PI * Math.round(a / (2 * PI));
/** How fast one moves on a knee, m/s; so much farther from the thing than where one knelt is «away», m; how near the eyes come to a wall, m. */
const PACE = 0.95, AWAY = 1.2, WALL = 0.14;
/** The keys that move the body on a knee, and those that bring it to its feet. */
export const STEPS = ['KeyW', 'KeyA', 'KeyS', 'KeyD'], RISE = ['KeyC', 'Space'];

export function createKnee(R) {
  const {g} = R;
  let K = null, stand = null;
  /** Would the eyes be in a wall or in the body of a vehicle there? */
  function shut(p) {
    for (const c of g.frame.colliders?.(p[0] - 0.4, p[2] - 0.4, p[0] + 0.4, p[2] + 0.4) ?? []) {
      if (c.type === 'box' && p[0] > c.min[0] - WALL && p[0] < c.max[0] + WALL && p[1] > c.min[1] && p[1] < c.max[1] && p[2] > c.min[2] - WALL && p[2] < c.max[2] + WALL) return true;
      if (c.type === 'obb' && p[1] > c.y0 && p[1] < c.y1) { const x = p[0] - c.x, z = p[2] - c.z; if (Math.abs(x * c.cos - z * c.sin) < c.hx + WALL && Math.abs(x * c.sin + z * c.cos) < c.hz + WALL) return true; }
    }
    return false;
  }
  /** The body goes where the keys say, the eyes the same way. */
  function stroll(dt) {
    const ax = (a, b) => (g.keys.has(a) ? 1 : 0) - (g.keys.has(b) ? 1 : 0), fwd = ax('KeyW', 'KeyS'), right = ax('KeyD', 'KeyA'), b = g.body, e = K.pose.eye;
    if (K.y != null) { const y = clamp((K.y - K.to[1]) * (1 - Math.exp(-dt * 6)), -0.7 * dt, 0.7 * dt); K.to[1] += y; e[1] += y; if (Math.abs(K.y - K.to[1]) < 0.002) K.y = null; }
    if (!fwd && !right && Math.hypot(b.vel[0], b.vel[2]) < 0.02) { b.vel[0] = b.vel[2] = 0; return; }
    const was = b.pos.slice(), old = b.yaw, inside = shut(K.to);
    b.yaw = K.yaw + g.head.yaw;
    stepBody(b, dt, {fwd, right, slow: PACE / ((b.crouch ?? 0) > 0.5 ? BODY.sneak : BODY.walk), crouch: !!g.crouch}, {colliders: (x0, z0, x1, z1) => g.frame.colliders(x0, z0, x1, z1), ground: g.frame.ground, g: g.frame.gravity});
    const s = Math.sin(b.yaw), c = Math.cos(b.yaw), dx = b.pos[0] - was[0], dz = b.pos[2] - was[2], along = dx * c - dz * s, ahead = -dx * s - dz * c;
    // Past a wall the eyes slide, as the feet do.
    const way = [[dx, dz], [along * c, -along * s], [-ahead * s, -ahead * c], [0, 0]].find(([x, z]) => inside || !shut([K.to[0] + x, K.to[1], K.to[2] + z]));
    b.pos[0] = was[0] + way[0]; b.pos[2] = was[2] + way[1]; b.yaw = old;
    // A wall may push the feet out at once; the eyes go no faster than a step.
    const l = Math.hypot(...way), m = l > 0 ? Math.min(1, 1.3 * PACE * dt / l) : 0;
    for (const [i, j] of [[0, 0], [2, 1]]) { K.to[i] += way[j] * m; e[i] += way[j] * m; }
    K.went += l * m;
    if (Math.hypot(K.to[0] - K.aim[0], K.to[2] - K.aim[2]) > K.far) self.up();
  }
  const self = {
    get on() { return !!K; },
    /** The eyes are down and still. */
    get ready() { return !!K && !K.out && K.k >= 1; },
    get moving() { return !!K && (K.out || K.k < 1); },
    id: () => K?.id ?? null,
    /** Where the eyes are down, of the frame. */
    get home() { return K?.to ?? null; },
    /** How far one has moved on the knee, m. */
    get went() { return K?.went ?? 0; },
    /** The way the knee looks when the head is straight. */
    get yaw() { return K?.yaw ?? 0; },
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
      K = {id, pose: g.pose, from, to, k: 0, s: 0.42 + 0.2 * dist(from, to), yaw: g.body.yaw, turn: wrap(yaw - g.body.yaw), tip: tip - g.body.pitch, out: false, aim: a, far: Math.hypot(a[0] - to[0], a[2] - to[2]) + AWAY, y: null, went: 0};
      R.sfx('rustle', {gain: 0.35});
      return true;
    },
    /** The work goes on at the thing beside: `at` is where the eyes would kneel before it, `aim` its middle (system points). */
    shift(id, at, aim) {
      if (!K || K.out) return;
      const F = g.frame, to = F.toLocal(at), a = F.toLocal(aim), feet = g.body.pos[1];
      Object.assign(K, {id, aim: a, far: Math.max(Math.hypot(a[0] - to[0], a[2] - to[2]), Math.hypot(a[0] - K.to[0], a[2] - K.to[2])) + AWAY, y: clamp(to[1], feet + 0.68, feet + (stand ?? 1.66))});
    },
    up() {
      if (!K || K.out) return;
      const p = g.body.pos;
      Object.assign(K, {out: true, from: K.pose.eye.slice(), to: [p[0], p[1] + (g.body.crouch ? 1.1 : stand ?? 1.66), p[2]], k: 0, s: 0.48, turn: 0, tip: 0});
      R.sfx('rustle', {gain: 0.3});
    },
    /** `walk`: the hands leave the feet free now. */
    step(dt, walk = true) {
      if (!K) return;
      const p = K.pose;
      if (g.pose !== p) { K = null; return; }
      if (K.k >= 1) { if (walk) stroll(dt); return; }
      const e0 = ease(K.k); K.k = Math.min(1, K.k + dt / K.s);
      const e = ease(K.k);
      for (let i = 0; i < 3; i++) p.eye[i] = lerp(K.from[i], K.to[i], e);
      K.yaw += K.turn * (e - e0); p.q = qYawPitch(K.yaw, 0);
      g.head.pitch = clamp(g.head.pitch + K.tip * (e - e0), -1.4, 1.3);
      if (K.k < 1 || !K.out) return;
      g.body.yaw = K.yaw + g.head.yaw; g.body.pitch = clamp(g.head.pitch, -1.4, 1.4); g.body.vel = [0, 0, 0];
      g.head = {yaw: 0, pitch: 0}; g.pose = null; K = null;
      R.sfx('step', {surface: 'dust', gain: 0.3, k: 0.4});
    },
  };
  return self;
}
