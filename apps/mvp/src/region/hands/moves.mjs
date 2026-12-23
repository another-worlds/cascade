// The movements with things: take, put, fill, drink, eat, wear, throw. The
// hand goes to where the thing really is and the thing goes with the hand.
import * as THREE from 'three';
import {gripMatrix, holdOf, isTwo, grip, handQ, mirrorQ, easeIO, easeOut, carryPose, restOf, SMALL, V, POSES} from './rig.mjs';
import {touchOf, natural} from './touch.mjs';
import {thingSize, thingBox} from '../things.mjs';

const clamp01 = (x) => Math.max(0, Math.min(1, x));
const mix = (a, b, k) => a + (b - a) * k;
const ONE = V(1, 1, 1), inv = new THREE.Quaternion(), UPV = V(0, 1, 0);
const kOf = (w) => Math.exp(mix(Math.log(SMALL), 0, clamp01(w * 1.15)));

/** The camera-frame matrix of a thing that stands at system point `p` with world turn `q`. */
export function camM(rig, p, q, out = new THREE.Matrix4()) {
  const v = rig.toCam(p, V());
  return out.compose(v, inv.copy(rig.camQ).invert().multiply(q), ONE);
}
/** The same for a thing whose own zero is not the middle of its underside: a weapon's is at its grip (things.mjs, `boxThing`). */
const zeroM = (rig, o, t, out) => { const M = camM(rig, t.p, t.q, out), c = thingBox(o.kind, o.data)?.mid; return c ? M.multiply(new THREE.Matrix4().makeTranslation(-c[0], -c[1], -c[2])) : M; };
/** Up of the world in the camera's frame. */
export const camUp = (rig, up = UPV) => V().copy(up).applyQuaternion(new THREE.Quaternion().copy(rig.camQ).invert());
/** The horizontal way from the shoulder to a camera-frame point. */
function reachDir(P, u, side = 1) { const d = V(P.x - 0.15 * side, P.y + 0.2, P.z - 0.02); d.addScaledVector(u, -d.dot(u)); if (d.lengthSq() < 1e-4) d.set(0, 0, -1).addScaledVector(u, u.z); return d.normalize(); }

const pA = V(), pB = V(), qA = new THREE.Quaternion(), qB = new THREE.Quaternion(), sA = V(), sB = V();
function blend(A, B, k, out, arc = 0, u = null) {
  A.decompose(pA, qA, sA); B.decompose(pB, qB, sB);
  pA.lerp(pB, k); if (arc && u) pA.addScaledVector(u, Math.sin(Math.PI * k) * arc);
  return out.compose(pA, qA.slerp(qB, k), sA.lerp(sB, k));
}

/** The way to a point and back: 0 at rest, 1 at the point. `stay` — the share of the time at it. */
const there = (p, at, stay = 0.04) => (p < at ? easeIO(p / at) : p < at + stay ? 1 : 1 - easeIO((p - at - stay) / Math.max(0.01, 1 - at - stay)));

/**
 * Take a thing that stands somewhere. `o.at()` → {p, q}: where it stands
 * (system point, world turn); `o.up` the way up there. `run` moves it into
 * the hand (and calls rig.take).
 */
export function takeMove(rig, o) {
  holdOf(o.kind, o.data);
  const two = isTwo(o.kind), s = o.s ?? (two ? 0.8 : 0.46), at = o.share ?? 0.5;
  const c = {clip: 'take', s, at, both: two, side: o.side ?? 1, run: o.run, end: o.end, step: o.step};
  const T0 = {R: null, L: null};
  c.frame = (arm, p, x) => {
    const w = there(p, at);
    let T = T0[arm.side > 0 ? 'R' : 'L'];
    if (p <= at || !T) {
      const t = o.at(), M = zeroM(rig, o, t), u = camUp(rig, o.up);
      if (!two && holdOf(o.kind).type === 'grip') { const P = V().setFromMatrixPosition(M); M.compose(P, natural(o.kind, reachDir(P, u), u), ONE); }
      T = T0[arm.side > 0 ? 'R' : 'L'] = touchOf(o.kind, o.data, M, arm.side);
    }
    x.W.lerp(T.w, w); x.Q.slerp(T.q, w);
    const arc = p < at ? Math.sin(Math.PI * clamp01(p / at)) * 0.03 : 0;
    x.W.x += arc * arm.side; x.W.y += arc;
    const near = clamp01((p - at + 0.16) / 0.14);
    return {pose: p < at ? (near < 0.35 ? POSES.open : T.pose) : x.pose, k: kOf(w)};
  };
  return c;
}

/**
 * Carry the held thing to a place: `o.to()` → {p, q} (where its underside
 * will stand). `release`: it stays there and the hand comes back empty;
 * without it the thing comes back too (filling at the tap; `loop` holds it).
 */
export function placeMove(rig, o) {
  const two = isTwo(o.kind), h = holdOf(o.kind), s = o.s ?? (two ? 0.9 : 0.5), at = o.share ?? 0.55;
  const c = {clip: o.clip ?? 'put', s, at, both: two, side: 1, run: o.run, end: o.end, loop: o.loop, step: o.step};
  const rest = new THREE.Matrix4(), M = new THREE.Matrix4(), now = new THREE.Matrix4(), held = new THREE.Matrix4();
  let have = false;
  const where = () => zeroM(rig, o, o.to(), M);
  c.frame = (arm, p, x) => {
    const w = there(p, at, o.release ? 0.05 : 0.02), let_ = o.release && p > at;
    if (two) held.copy(carryPose(o.kind, o.data).m);
    else if (arm.side > 0) held.compose(x.W, x.Q, ONE).multiply(gripMatrix(o.kind, rest));
    if (!let_ || !have) { where(); have = true; }
    let T;
    if (two) { blend(held, M, w, now, 0.03, camUp(rig)); T = touchOf(o.kind, o.data, let_ ? M : now, arm.side); if (!let_) { x.W.copy(T.w); x.Q.copy(T.q); return {pose: T.pose, k: kOf(w)}; } }
    else T = touchOf(o.kind, o.data, M, arm.side);
    x.W.lerp(T.w, w); x.Q.slerp(T.q, w);
    if (p < at) { const a = Math.sin(Math.PI * clamp01(p / at)) * 0.035; x.W.y += a; }
    return {pose: let_ ? (w > 0.5 ? POSES.open : x.pose) : T.pose, k: kOf(w)};
  };
  if (h.type !== 'grip') c.thing = (p, out) => {
    if (o.release && p > at) return false;
    blend(held, M, there(p, at, 0.02), out, two ? 0.03 : 0.045, camUp(rig));
    return true;
  };
  return c;
}

const K = (w, fingers, back) => ({w, q: handQ(fingers, back)});
/** Where the hand puts things away and takes them from (camera frame, right hand). */
export const AT = {
  belt: K([0.25, -0.60, -0.14], [-0.25, -0.75, -0.6], [0.95, -0.1, -0.25]),
  hip: K([0.30, -0.62, -0.10], [-0.10, -0.90, -0.4], [0.97, -0.1, -0.1]),
  pack: K([0.33, 0.02, 0.10], [-0.35, 0.35, 0.87], [0.85, 0.35, 0.2]),
  sling: K([0.34, 0.02, 0.06], [-0.45, 0.45, 0.77], [0.80, 0.45, 0.2]),
};

/** Put away (`draw` false) or take out (`draw` true) by a way through `at`. */
export function awayMove(rig, o) {
  const a = AT[o.where] ?? AT.belt, over = o.where === 'pack' || o.where === 'sling' || o.where === 'back';
  const s = o.s ?? (over ? 0.9 : 0.5), at = o.share ?? 0.5;
  const mid = over ? K([0.36, -0.10, -0.22], [-0.30, 0.55, -0.6], [0.9, 0.25, -0.1]) : null;
  const c = {clip: 'away', s, at, side: 1, both: !!o.both, run: o.run, end: o.end, step: o.step};
  const q0 = new THREE.Quaternion();
  c.frame = (arm, p, x) => {
    const back = p >= at, k = back ? 1 - easeOut((p - at) / (1 - at)) : easeIO(p / at);
    const to = (e, w) => { V1.set(e.w[0] * arm.side, e.w[1], e.w[2]); if (arm.side > 0) q0.copy(e.q); else mirrorQ(e.q, q0); x.W.lerp(V1, w); x.Q.slerp(q0, w); };
    if (mid) { const m = Math.sin(Math.PI * Math.min(1, k * 0.95)); to(mid, m * 0.9); to(a, clamp01((k - 0.35) / 0.65) ** 1.4); } else to(a, k);
    return {pose: x.pose, k: SMALL};
  };
  return c;
}
const V1 = V();

/** Mouth of the player, camera frame. */
const MOUTH = V(0.004, -0.088, -0.105);
/** The held thing's matrix with its mouth at the lips; `t` 0…1 how high its bottom is. */
export function atLips(kind, t, out = new THREE.Matrix4()) {
  const h = holdOf(kind), m = h.mouth ?? [0, 0.05, 0];
  // The way from the base to the mouth of the vessel: toward the face and down.
  const y = V(-0.10, -mix(-0.10, 0.62, t), mix(0.62, 0.80, t)).normalize();
  const z = V(0.80, -0.62, -0.10); z.addScaledVector(y, -z.dot(y)).normalize();
  const x = V().crossVectors(y, z), q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
  if (h.r) q.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(...h.r)));
  const p = V(...m).applyQuaternion(q).negate().add(MOUTH);
  return out.compose(p, q, ONE);
}
/**
 * Drink: up to the lips, a swallow every `each` seconds while `more()` says so,
 * and back. `sip()` is called for each swallow; `tilt()` 0…1 how empty it is.
 */
export function drinkMove(rig, o) {
  const s = 1.35, a = 0.30, b = 0.70;
  const M = new THREE.Matrix4(), g = gripMatrix(o.kind).invert(), p1 = V(), q1 = new THREE.Quaternion(), sc = V();
  let clock = 0, tilt = 0.35, n = 0;
  const c = {clip: 'drink', s, at: a, side: 1, end: o.end};
  c.step = (p, dt) => {
    tilt += (mix(0.42, 1, o.tilt()) - tilt) * Math.min(1, dt * 4);
    if (p < a || p > b) return;
    clock += dt;
    if (n === 0 || clock >= o.each) { if (n === 0 || o.more()) { clock = 0; n++; o.sip(n); } }
    // Stay at the lips while there is more to drink.
    if (p > b - 0.04 && clock < o.each && o.more(true)) c.t = Math.min(c.t, (b - 0.03) * s);
  };
  c.frame = (arm, p, x) => {
    const w = p < a ? easeIO(p / a) : p < b ? 1 : 1 - easeIO((p - b) / (1 - b));
    atLips(o.kind, tilt + 0.02 * Math.sin(clock * 9), M).multiply(g).decompose(p1, q1, sc);
    x.W.lerp(p1, w); x.Q.slerp(q1, w);
    if (p < a) x.W.z -= Math.sin(Math.PI * p / a) * 0.05;
    return {pose: x.pose, k: mix(SMALL, 0.86, easeIO(w))};
  };
  return c;
}

/** Key poses in time: [{t, w, q, pose?, k?} | {t, rest: true}], for either hand. */
export function keysMove(o) {
  const c = {clip: o.clip ?? 'keys', s: o.s, at: o.at ?? 0.5, run: o.run, end: o.end, step: o.step, loop: o.loop, both: !!(o.R && o.L), side: o.R ? 1 : -1, thing: o.thing};
  const wA = V(), wB = V(), a = new THREE.Quaternion(), b = new THREE.Quaternion();
  c.frame = (arm, p, x) => {
    const Ks = arm.side > 0 ? o.R : o.L;
    if (!Ks) return null;
    let i = 0; while (i + 2 < Ks.length && p > Ks[i + 1].t) i++;
    const A = Ks[i], B = Ks[i + 1], k = (B.ease ?? easeIO)(clamp01((p - A.t) / Math.max(1e-4, B.t - A.t)));
    const get = (e, W, Q) => { if (e.rest) { W.copy(x.W); Q.copy(x.Q); } else { const w = typeof e.w === 'function' ? e.w() : e.w; if (w.isVector3) W.copy(w); else W.set(w[0], w[1], w[2]); Q.copy(typeof e.q === 'function' ? e.q() : e.q); } };
    get(A, wA, a); get(B, wB, b);
    x.W.lerpVectors(wA, wB, k); x.Q.slerpQuaternions(a, b, k);
    return {pose: (k < 0.55 ? A.pose : B.pose) ?? x.pose, k: Math.exp(mix(Math.log(A.k ?? SMALL), Math.log(B.k ?? SMALL), k))};
  };
  return c;
}

/** Throw: the arm goes back and waits while `hold()`; then forward, `let()` at the front. */
export function throwMove(rig, o) {
  const two = isTwo(o.kind);
  const rest = {t: 0, rest: true}, Ks = [rest, {t: 0.42, ...K([0.27, 0.035, -0.20], [-0.20, 0.72, -0.62], [0.95, 0.10, -0.15])}, {t: 0.60, ...K([0.10, 0.00, -0.60], [-0.12, -0.12, -0.98], [0.75, 0.65, 0]), ease: (x) => x * x}, {t: 1, rest: true}];
  const c = keysMove({clip: 'throw', s: 0.72, at: 0.42, R: Ks, end: o.end, loop: o.hold});
  let gone = false;
  const M0 = carryPose(o.kind, o.data ?? {}).m, now = new THREE.Matrix4(), p0 = V();
  c.both = two;
  if (two) {
    const f = (p) => (p < 0.42 ? -easeIO(p / 0.42) * 0.10 : p < 0.6 ? mix(-0.10, 0.30, ((p - 0.42) / 0.18) ** 2) : 0.30 * (1 - easeIO((p - 0.6) / 0.4)));
    const pose = (p) => { now.copy(M0); p0.setFromMatrixPosition(M0); p0.z -= f(p); p0.y += Math.abs(f(p)) * 0.35; return now.setPosition(p0); };
    c.frame = (arm, p, x) => { const T = touchOf(o.kind, o.data, pose(p), arm.side); if (p < 0.6) { x.W.copy(T.w); x.Q.copy(T.q); } else { const k = easeIO((p - 0.6) / 0.4); x.W.lerpVectors(T.w, x.W.clone(), k); x.Q.slerpQuaternions(T.q, x.Q.clone(), k); } return {pose: p < 0.6 ? T.pose : POSES.open, k: SMALL}; };
    c.thing = (p, out) => { if (gone) return false; out.copy(pose(p)); return true; };
  } else { const f = c.frame; c.frame = (arm, p, x) => { const r = f(arm, p, x); if (r && p > 0.58) r.pose = POSES.open; return r; }; }
  c.step = (p) => { if (!gone && p >= 0.585) { gone = true; o.let(); } };
  return c;
}
export {K, kOf, natural, reachDir, blend, grip, thingSize, restOf, there, POSES, handQ};
