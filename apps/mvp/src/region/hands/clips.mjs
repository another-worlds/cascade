// The movements of the hands: how a hand goes to a real point of the world,
// what it does there and how it comes back. Each clip is a function from the
// time share of the movement to the wrist's place, its turn and the fingers.
import * as THREE from 'three';
import {POSES, grip, handQ, mirrorQ, easeIO, easeOut, holdOf, gripMatrix, restOf, SMALL, V, PALM_Y} from './rig.mjs';
import {FINGERS} from './model.mjs';

const D = Math.PI / 180;
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const mix = (a, b, k) => a + (b - a) * k;

/** The point of the hand that must meet the target, in the hand's own frame (right). */
function tipOf(p, i = 0) {
  const F = FINGERS[i], a = p.f[i], m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(-a[1], -(F.yaw + a[0]), 0, 'YXZ')).setPosition(...F.k), t = new THREE.Matrix4();
  for (let j = 1; j < 3; j++) m.multiply(t.makeRotationX(-a[j + 1]).setPosition(0, 0, -F.L[j - 1]));
  return V(0, -F.r[3] * 0.4, -F.L[2] - F.r[3] * 0.8).applyMatrix4(m);
}
const TIP = tipOf(POSES.press), PINCH = tipOf(POSES.pinch).add(V(0, -0.006, 0.004));
const fistAt = (R) => V(0, PALM_Y - R, -0.066);

/** Default times, s, and the share of the time when the hand is at the point. */
export const CLIP = {
  reach: {s: 0.5, at: 0.5}, take: {s: 0.42, at: 0.45}, put: {s: 0.5, at: 0.52}, press: {s: 0.42, at: 0.5}, turn: {s: 1.1, at: 0.5},
  pull: {s: 0.8, at: 0.6}, lever: {s: 0.8, at: 0.6}, insert: {s: 0.8, at: 0.55}, hold: {s: 1.5, at: 0.3},
};

const P = V(), dir = V(), F = V(), up = V(0, 1, 0), camUp = V(), q0 = new THREE.Quaternion(), roll = new THREE.Quaternion();

/**
 * A movement to a system point and back. `o`: target (a point or a function),
 * s, at, run, end, two (both hands), side, low (the hand comes from above),
 * R (radius of what it grips), stay (seconds at the point, for `hold`).
 */
export function goClip(rig, clip, o = {}) {
  const d = CLIP[clip] ?? CLIP.reach, s = o.s ?? d.s, at = o.at ?? d.at;
  const R = o.R ?? (clip === 'turn' ? 0.012 : 0.0145);
  const target = typeof o.target === 'function' ? o.target : () => o.target;
  const c = {clip, s, at, run: o.run, end: o.end, both: !!o.two, side: o.side ?? 1, loop: o.loop, keep: o.keep, step: o.step, thing: o.thing};
  c.frame = (arm, p, x) => {
    const t = target();
    if (!t) return null;
    rig.toCam(t, P);
    const sd = arm.side;
    // To the point in `a`, there for a moment, back in the rest of the time.
    const w0 = Math.max(0.05, at - (clip === 'hold' || clip === 'turn' ? 0.28 : 0.04)), w1 = clip === 'hold' ? 0.88 : clip === 'turn' ? at + 0.22 : at + 0.03;
    const w = p < w0 ? easeIO(p / w0) : p < w1 ? 1 : 1 - easeIO((p - w1) / (1 - w1));
    const here = clamp01((p - w0) / Math.max(0.01, w1 - w0));
    camUp.copy(up).applyQuaternion(q0.copy(rig.camQ).invert());
    dir.set(P.x - 0.17 * sd, P.y + 0.24, P.z - 0.05).normalize();
    let pose = POSES.open, close = grip(o.grab ?? 0.03);
    F.copy(fistAt(o.grab ?? 0.03));
    const fall = clamp01((-camUp.dot(P) - 0.75) / 0.5); // a thing on the ground is taken from above
    if (clip === 'press') { F.copy(TIP); pose = POSES.press; close = POSES.press; handQ([dir.x, dir.y, dir.z], [0.22 * sd, 1, 0.35], q0); P.addScaledVector(dir, here > 0 && here < 1 ? 0.006 * Math.sin(here * Math.PI) : 0); if (o.two) P.x += 0.03 * sd; }
    else if (clip === 'turn') { F.copy(fistAt(R)); close = grip(R); const a = mix(-0.75, 0.75, easeIO(here)) * (o.turn ?? 1) * sd; camUp.applyAxisAngle(dir, a); handQ([dir.x * 0.75 + camUp.x * 0.66, dir.y * 0.75 + camUp.y * 0.66, dir.z * 0.75 + camUp.z * 0.66], [-dir.x + camUp.x, -dir.y + camUp.y, -dir.z + camUp.z], q0); P.addScaledVector(camUp, 0.035); }
    else if (clip === 'pull') { F.copy(fistAt(R)); close = grip(R); handQ([dir.x, dir.y, dir.z], [0.15 * sd, 1, 0.3], q0); P.addScaledVector(dir, -0.24 * easeIO(clamp01((p - at + 0.12) / 0.2)) * (p > at - 0.12 ? 1 : 0)); }
    else if (clip === 'lever') { F.copy(fistAt(R)); close = grip(R); handQ([dir.x, dir.y, dir.z], [0.15 * sd, 1, 0.3], q0); P.addScaledVector(camUp, -0.22 * easeIO(clamp01((p - at + 0.18) / 0.22))); }
    else if (clip === 'insert') { F.copy(PINCH); pose = close = POSES.pinch; handQ([dir.x, dir.y, dir.z], [0.55 * sd, 0.85, 0.2], q0); P.addScaledVector(dir, -0.05 * (1 - easeIO(clamp01(here * 1.6)))); }
    else {
      const flat = Math.max(fall, o.low ? 1 : 0);
      const fx = mix(dir.x, dir.x * 0.5, flat), fy = mix(dir.y * 0.55, dir.y - 0.25, flat), fz = mix(dir.z, dir.z * 0.6 - 0.25, flat);
      handQ([fx, fy, fz], [mix(1, 0.25, flat) * sd, mix(0.2, 0.9, flat), mix(0.05, -0.5, flat)], q0);
      if (o.two) P.x += 0.09 * sd;
    }
    if (sd < 0) F.x *= -1;
    F.applyQuaternion(q0);
    P.sub(F);
    x.W.lerp(P, w); x.Q.slerp(q0, w);
    // Not in a straight line: a little over and out.
    const arc = Math.sin(Math.PI * clamp01(p < w0 ? p / w0 : 0)) * 0.035;
    x.W.x += arc * 0.8 * sd; x.W.y += arc;
    const shut = p >= at - 0.10 && (p < 0.93 || !x.on) && !(clip === 'put' && p >= at);
    return {pose: w < 0.12 && p > at ? x.pose : clip === 'put' ? (p < at ? x.pose : POSES.open) : shut ? close : pose, k: Math.exp(mix(Math.log(SMALL), 0, Math.min(1, w * 1.15))), f: null};
  };
  return c;
}

/**
 * A movement by key poses in the camera's frame (drinking, the belt, the pack):
 * `keys` = [{t, w: [x, y, z], q, pose?, k?}], `t` a share of the time; the
 * first and the last key may be 'rest' (where the hand is by itself).
 */
export function keyClip(o) {
  const c = {clip: o.clip ?? 'key', s: o.s, at: o.at ?? 0.5, run: o.run, end: o.end, side: o.side ?? 1, both: !!o.both, step: o.step, thing: o.thing, loop: o.loop};
  c.frame = (arm, p, x) => {
    const K = arm.side === (o.side ?? 1) || o.both ? o.keys : null;
    if (!K) return null;
    let i = 0; while (i + 1 < K.length - 1 && p > K[i + 1].t) i++;
    const a = K[i], b = K[i + 1], k = (b.ease ?? easeIO)(clamp01((p - a.t) / Math.max(1e-4, b.t - a.t)));
    const get = (e, W, Q) => {
      if (e.rest) { W.copy(x.W); Q.copy(x.Q); return; }
      W.set(e.w[0] * arm.side, e.w[1], e.w[2]);
      if (arm.side > 0) Q.copy(e.q); else mirrorQ(e.q, Q);
    };
    get(a, tA, qA); get(b, tB, qB);
    x.W.lerpVectors(tA, tB, k); x.Q.slerpQuaternions(qA, qB, k);
    return {pose: (k < 0.5 ? a.pose : b.pose) ?? x.pose, k: Math.exp(mix(Math.log(a.k ?? SMALL), Math.log(b.k ?? SMALL), k)), f: null};
  };
  return c;
}
const tA = V(), tB = V(), qA = new THREE.Quaternion(), qB = new THREE.Quaternion();

/** The wrist's key pose for a held thing standing by matrix `m` (camera frame): the hand goes where its thing goes. */
export function wristFor(kind, m) {
  const h = m.clone().multiply(gripMatrix(kind).invert()), p = V(), q = new THREE.Quaternion();
  h.decompose(p, q, new THREE.Vector3());
  return {w: [p.x, p.y, p.z], q};
}
export {easeOut, easeIO, holdOf, restOf, D, mix, clamp01, SMALL, V, handQ, POSES, grip};
