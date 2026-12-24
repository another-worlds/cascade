// How the player's arms move. Everything is laid out in the camera's frame in
// metres (x right, y up, z back, the eyes at 0) and drawn under one root that
// may be made smaller about the eyes: the picture does not change, but a hand
// that only holds something never cuts into a wall; when the hand goes to a
// real point of the world the root grows back to full size on the way, so at
// the moment of the touch it is really there.
import * as THREE from 'three';
import {buildArm, FINGERS, THUMB, UPPER, FORE} from './model.mjs';
import {thingSize, thingHandles} from '../things.mjs';
import {touchOf} from './touch.mjs';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const clamp01 = (x) => Math.max(0, Math.min(1, x));
export const easeIO = (x) => { x = clamp01(x); return x * x * (3 - 2 * x); };
export const easeOut = (x) => 1 - (1 - clamp01(x)) ** 3;
export const easeIn = (x) => clamp01(x) ** 2.2;
const D = Math.PI / 180;

/** The palm's skin below the wrist's line, m: where a held bar touches. */
const PALM_Y = -0.0175;
/** Size of the picture of a hand that only holds (1 — real size). */
export const SMALL = 0.45;
const SHOULDER = [0.19, -0.27, 0.07];

// ---------- finger poses ----------

/** Fingers wrapped round a bar of radius R lying across the palm: angles by geometry, for any R. */
function wrap(R, tight = 0) {
  const cy = PALM_Y - R, cz = -0.066, f = [];
  for (const F of FINGERS) {
    // In the plane (y, z): from the knuckle each phalanx lies against the bar.
    let y = F.k[1], z = F.k[2], prev = 0; const a = [];
    for (let j = 0; j < 3; j++) {
      const r = R + (F.r[j] + F.r[j + 1]) / 2 - tight, dy = cy - y, dz = cz - z, dist = Math.hypot(dy, dz);
      let to = Math.atan2(-dy, -dz); // the direction's turn down from −z
      if (to < -Math.PI / 2) to += 2 * Math.PI; // a joint past the middle of a thin bar
      const off = Math.asin(Math.min(1, r / Math.max(dist, 1e-6)));
      let dir = to - off;
      dir = Math.max(prev - 0.05, Math.min(prev + (j === 0 ? 1.45 : 1.75), dir));
      a.push(dir - prev); prev = dir;
      y -= Math.sin(dir) * F.L[j]; z -= Math.cos(dir) * F.L[j];
    }
    f.push([-F.yaw * 0.82, ...a]);
  }
  // The thumb goes round the other side.
  const th = [], rT = R + 0.0135; let ty = THUMB.k[1], tz = THUMB.k[2], x = [-0.42, -0.12, 0.16], last = null;
  for (let j = 0; j < 3; j++) {
    const dy = cy - ty, dz = cz - tz, dist = Math.hypot(dy, dz), to = Math.atan2(-dy, -dz), off = Math.asin(Math.min(1, rT / Math.max(dist, 1e-6)));
    let dir = to + off; if (last != null) dir = Math.max(last - 1.1, Math.min(last + 0.1, dir)); dir = Math.min(dir, 1.75);
    const v = V(x[j], -Math.sin(dir), -Math.cos(dir)).normalize(); th.push(v); last = dir;
    ty += v.y * THUMB.L[j]; tz += v.z * THUMB.L[j];
  }
  return {f, th};
}
const flat3 = (a) => a.map((v) => V(...v).normalize());
const spread = (k) => FINGERS.map((F) => -F.yaw * k);
function pose(f, th, k = 0.8) { const s = spread(k); return {f: f.map((a, i) => [s[i] + (a[3] ?? 0), a[0] * D, a[1] * D, a[2] * D]), th: flat3(th)}; }
/** Named poses: flexion of the three joints of each finger in degrees, directions of the thumb's bones. */
export const POSES = {
  rest: pose([[18, 26, 14], [22, 30, 16], [26, 32, 18], [30, 34, 18]], [[-0.55, -0.42, -0.72], [-0.32, -0.42, -0.85], [-0.12, -0.40, -0.91]]),
  open: pose([[4, 16, 10], [6, 16, 10], [9, 18, 10], [12, 20, 12]], [[-0.62, -0.62, -0.48], [-0.42, -0.62, -0.66], [-0.22, -0.52, -0.82]], 0.35),
  palm: pose([[14, 16, 10], [12, 15, 9], [13, 17, 10], [17, 21, 12]], [[-0.86, -0.18, -0.48], [-0.78, -0.22, -0.60], [-0.62, -0.30, -0.72]], 0.5),
  flat: pose([[3, 6, 4], [3, 6, 4], [4, 7, 5], [6, 9, 6]], [[-0.68, -0.30, -0.68], [-0.45, -0.26, -0.86], [-0.30, -0.18, -0.94]], 0.8),
  under: pose([[30, 14, 8], [30, 14, 8], [31, 15, 8], [33, 17, 9]], [[-0.80, 0.02, -0.60], [-0.62, 0.05, -0.78], [-0.44, 0.02, -0.90]], 0.85),
  press: pose([[6, 8, 5], [62, 78, 40], [68, 82, 42], [72, 82, 42]], [[-0.34, -0.72, -0.60], [0.06, -0.60, -0.80], [0.42, -0.42, -0.80]], 0.85),
  pinch: pose([[44, 42, 22], [48, 46, 24], [44, 50, 26], [42, 52, 28]], [[-0.36, -0.72, -0.60], [-0.12, -0.56, -0.82], [0.08, -0.30, -0.95]], 0.95),
  fist: wrap(0.0125),
  /** At the side of a box: the fingers under its lower edge, the thumb over the wall. */
  box: pose([[26, 20, 12], [27, 20, 12], [28, 21, 12], [30, 22, 13]], [[-0.80, -0.30, -0.52], [-0.35, -0.80, -0.48], [0, -0.90, -0.42]], 0.7),
};
const WRAPS = new Map();
export const grip = (R, tight = 0) => { const k = `${Math.round(R * 2000)}:${tight}`; if (!WRAPS.has(k)) WRAPS.set(k, wrap(R, tight)); return WRAPS.get(k); };

// ---------- how each kind is held ----------

/** Basis of the hand's own frame for a thing held upright in the fist: y → thumb side, z → the wrist. */
const UPRIGHT = new THREE.Matrix4().makeBasis(V(0, 1, 0), V(-1, 0, 0), V(0, 0, 1));
/** On the open palm: up → out of the palm. */
const ON_PALM = new THREE.Matrix4().makeBasis(V(-1, 0, 0), V(0, -1, 0), V(0, 0, 1));
/**
 * type 'grip': `R` the bar's radius, `p` the point of the thing in the middle
 * of the fist, `r` a turn of the thing before that. 'palm': it lies on the
 * open hand, `p` the point over the palm. 'two': both hands under its sides.
 */
const HOLD = {
  bottle: {type: 'grip', R: 0.0345, p: [0, 0.088, 0], mouth: [0, 0.226, 0]},
  canteen: {type: 'grip', R: 0.047, p: [0.012, 0.086, 0], r: [0, 0.5, 0], mouth: [0, 0.236, 0], pour: 0.236},
  can: {type: 'grip', R: 0.0335, p: [0, 0.078, 0], mouth: [-0.0276, 0.1575, 0]},
  // Round its body, the handle looks away from the palm: the fist never meets it.
  cup: {type: 'grip', R: 0.0405, p: [0, 0.047, 0], r: [0, -2.36, 0], mouth: [0.0284, 0.094, 0.0282]},
  air: {type: 'grip', R: 0.052, p: [0, 0.12, 0]},
  medpen: {type: 'grip', R: 0.0135, p: [0.012, 0.0135, 0], r: [0, 0, -Math.PI / 2]},
  battery: {type: 'grip', R: 0.028, p: [0.0, 0.019, 0], r: [0, 0, -Math.PI / 2]},
  // A weapon's own up is the thumb's side of the fist, its muzzle looks where the fingers do.
  carbine: {type: 'grip', R: 0.022, p: [0.17, 0.026, 0.09], b: [V(0, 0, 1), V(0, 1, 0), V(-1, 0, 0)], tool: true},
  pistol: {type: 'grip', R: 0.021, p: [0.064, 0.0145, 0.084], b: [V(0, 0, 1), V(0, -1, 0), V(1, 0, 0)], tool: true},
  drill: {type: 'grip', R: 0.0145, p: [0.18, 0.066, 0], r: [0, -Math.PI / 2, 0], tool: true},
  tester: {type: 'palm', p: [0, 0, 0.012], yaw: 0.45},
  wrench: {type: 'grip', R: 0.0155, p: [0.085, 0.013, 0], r: [0, 0.4, -Math.PI / 2]},
  ration: {type: 'palm', p: [0, 0, 0], yaw: 0.5}, chunk: {type: 'palm', p: [0, 0.004, 0], drop: 0.012}, ingot: {type: 'palm', p: [0, 0, 0], yaw: 1.15}, part: {type: 'palm', p: [0, 0, 0], yaw: 0.5},
  keycard: {type: 'palm', p: [0, 0, 0], drop: 0.006, yaw: 0.5}, chip: {type: 'palm', p: [0, 0, 0], drop: 0.004},
  handbox: {type: 'two'}, module: {type: 'two'}, parcel: {type: 'two'}, backpack: {type: 'grip', R: 0.0105, p: [0, 0.474, -0.045], r: [0, Math.PI / 2, 0]},
};
/** Another part says how its thing is held (labour/carry.mjs); `rest` is the wrist's own place for it, `left` {w, q, pose} the other hand's; `fit(data)` changes the hold for this very thing when the hand goes to it (gunkit/things.mjs). */
export const addHold = (kind, h) => { HOLD[kind] = h; };
export const holdOf = (kind, data = null) => { const h = HOLD[kind]; if (data) h?.fit?.(data); return h ?? {type: 'palm', p: [0, 0, 0]}; };
export const isTwo = (kind) => holdOf(kind).type === 'two';
/** The thing's matrix in the frame of the hand that holds it. */
export function gripMatrix(kind, out = new THREE.Matrix4()) {
  const h = holdOf(kind), p = h.p ?? [0, 0, 0];
  const pre = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...(h.r ?? [0, h.yaw ?? 0, 0]))).multiply(new THREE.Matrix4().makeTranslation(-p[0], -p[1], -p[2]));
  if (h.b) return out.makeTranslation(0, PALM_Y - h.R, -0.066).multiply(new THREE.Matrix4().makeBasis(...h.b)).multiply(new THREE.Matrix4().makeTranslation(-p[0], -p[1], -p[2]));
  if (h.type === 'grip') return out.makeTranslation(0, PALM_Y - h.R, -0.066).multiply(UPRIGHT).multiply(pre);
  return out.makeTranslation(0.002, PALM_Y - 0.004 - (h.drop ?? 0), -0.078).multiply(ON_PALM).multiply(pre);
}
export const poseOf = (kind, data) => { const h = holdOf(kind); return h.type === 'grip' ? grip(h.R) : h.type === 'two' ? (thingHandles(kind, data) ? grip(0.0115) : POSES.box) : POSES.palm; };

/** The hand's turn from where its fingers point and where its back looks (camera frame). */
export function handQ(fingers, back, out = new THREE.Quaternion()) {
  const z = V(-fingers[0], -fingers[1], -fingers[2]).normalize(), y = V(...back); y.addScaledVector(z, -y.dot(z)).normalize();
  const x = new THREE.Vector3().crossVectors(y, z);
  return out.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
}
/** Where a hand rests with a thing in it: the wrist, its turn (right hand; the left is mirrored). */
export function restOf(kind) {
  const h = holdOf(kind);
  if (h.rest) return h.rest;
  if (h.tool) return {w: [0.205, -0.205, -0.330], q: handQ([-0.10, 0.03, -1], [0.97, 0.20, 0])};
  if (h.type === 'grip') return {w: [0.222, -0.212, -0.345], q: handQ([-0.28, 0.16, -0.95], [0.95, 0.10, -0.26])};
  return {w: [0.212, -0.236, -0.315], q: handQ([-0.46, 0.20, -0.87], [0.12, -0.95, -0.24])};
}
/** A long weapon in a seat: its butt on the knee, its muzzle up, clear of the glass and of the yoke. */
const UPRIGHT_LONG = {w: [0.295, -0.43, -0.29], q: handQ([0.02, 0.98, -0.18], [0.93, 0.02, -0.36])};
const HIDE = {w: [0.27, -0.66, -0.20], q: handQ([-0.1, -0.2, -0.97], [0.35, 0.9, 0])};
const mirrorQ = (q, out) => out.set(q.x, -q.y, -q.z, q.w);

/** Where a thing carried in both hands stands before the player (camera frame). */
export function carryPose(kind, data) {
  const [w, h, d] = thingSize(kind, data);
  const m = new THREE.Matrix4().makeRotationX(0.10);
  return {m: m.setPosition(0, -0.225 - h, -0.38 - d * 0.5), w, h, d};
}

// ---------- one arm ----------

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _e = new THREE.Euler();
const S = V(), E = V(), dirV = V(), pole = V(), up = V(), xA = V(), yA = V(), zA = V(), tV = V();
const ONE = V(1, 1, 1);

function setSeg(b, from, to, upV, sz) {
  zA.subVectors(from, to).normalize();
  yA.copy(upV).addScaledVector(zA, -upV.dot(zA)); if (yA.lengthSq() < 1e-8) yA.set(0, 1, 0); yA.normalize();
  xA.crossVectors(yA, zA);
  b.matrix.makeBasis(xA, yA, zA.multiplyScalar(sz)).setPosition(from);
}

function createArm(side) {
  const A = buildArm(side);
  const a = {brace: null, seat: null, back: 1, side, mesh: A.mesh, bones: A.bones, w: V(HIDE.w[0] * side, HIDE.w[1], HIDE.w[2]), q: new THREE.Quaternion(), pose: {f: FINGERS.map(() => [0, 0, 0, 0]), th: THUMB.dir.map((d) => V(...d))}, H: new THREE.Matrix4(), vis: 0, tip: V()};
  a.q.copy(side > 0 ? HIDE.q : mirrorQ(HIDE.q, new THREE.Quaternion()));
  for (const n of ['f']) POSES.rest[n].forEach((v, i) => { a.pose[n][i] = v.slice(); });
  /** Bend the fingers toward a pose by the share `k`. */
  a.bend = (p, k) => {
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) a.pose.f[i][j] += (p.f[i][j] - a.pose.f[i][j]) * k;
    for (let j = 0; j < 3; j++) a.pose.th[j].lerp(p.th[j], k).normalize();
  };
  /** Put the bones where the wrist `w` and its turn `q` say. */
  a.solve = () => {
    const H = a.H.compose(a.w, a.q, ONE), B = a.bones;
    B[2].matrix.copy(H);
    S.set(SHOULDER[0] * side, SHOULDER[1], SHOULDER[2]);
    if (a.brace) S.lerp(a.brace.s, a.brace.k);
    dirV.subVectors(a.w, S);
    const dist = Math.max(dirV.length(), 1e-4), reach = (UPPER + FORE) * 0.985, st = Math.max(1, dist / reach), L1 = UPPER * st, L2 = FORE * st;
    dirV.divideScalar(dist);
    const c = Math.max(-1, Math.min(1, (L1 * L1 + dist * dist - L2 * L2) / (2 * L1 * dist))), h = L1 * Math.sqrt(1 - c * c);
    pole.set(0.55 * side, -1, 0.25); if (a.brace) pole.lerp(a.brace.pole, a.brace.k);
    pole.addScaledVector(dirV, -pole.dot(dirV)).normalize();
    E.copy(S).addScaledVector(dirV, L1 * c).addScaledVector(pole, h);
    // The sleeve turns with the hand about half the way.
    up.set(0, 1, 0).applyQuaternion(a.q); tV.copy(pole).multiplyScalar(-0.55); up.add(tV);
    setSeg(B[1], E, a.w, up, st);
    setSeg(B[0], S, E, up, st);
    for (let i = 0; i < 4; i++) {
      const F = FINGERS[i], p = a.pose.f[i];
      let b = 3 + i * 3;
      _m.makeRotationFromEuler(_e.set(-p[1], -(F.yaw + p[0]) * side, 0, 'YXZ')).setPosition(F.k[0] * side, F.k[1], F.k[2]);
      B[b].matrix.multiplyMatrices(H, _m);
      for (let j = 1; j < 3; j++) { _m.makeRotationX(-p[j + 1]).setPosition(0, 0, -F.L[j - 1]); B[b + 1].matrix.multiplyMatrices(B[b].matrix, _m); b++; }
      if (i === 0) a.tip.set(0, -F.r[3] * 0.5, -F.L[2] - F.r[3] * 0.6).applyMatrix4(B[b].matrix);
    }
    tV.set(THUMB.k[0] * side, THUMB.k[1], THUMB.k[2]);
    for (let j = 0; j < 3; j++) {
      const r = THUMB.dir[j], t = a.pose.th[j];
      xA.set(r[0] * side, r[1], r[2]); yA.set(t.x * side, t.y, t.z);
      _q.setFromUnitVectors(xA, yA); _q2.setFromUnitVectors(zA.set(0, 0, -1), xA);
      _m.makeRotationFromQuaternion(_q.multiply(_q2)).setPosition(tV);
      B[15 + j].matrix.multiplyMatrices(H, _m);
      tV.addScaledVector(yA, THUMB.L[j]);
    }
  };
  return a;
}

// ---------- both arms and their movements ----------

/**
 * The rig: `root` hangs at the eyes. `play()` starts a movement; `step(dt)`
 * moves the clocks; `place(eye, camQ)` puts everything for the picture.
 */
export function createRig(scene) {
  const root = new THREE.Group();
  root.name = 'arms';
  const R = createArm(1), L = createArm(-1);
  root.add(R.mesh, L.mesh);
  root.visible = false;
  scene.add(root);
  const holder = new THREE.Group(); // the thing in the hand(s)
  holder.name = 'arms:held'; holder.matrixAutoUpdate = false;
  root.add(holder);
  // `brace(side)` → where a free hand leans (lean.mjs): {w, q: camera frame, k: 0…1, pose, s: the shoulder, pole: the elbow's side} or null.
  // `seat(side)` the same for the grips of a seat (cars/arms.mjs): stronger than an edge, and there although nothing may be held; `sits`: he rides in a cab.
  const rig = {root, R, L, holder, brace: null, seat: null, sits: false, k: SMALL, cur: null, held: null, two: false, show: true, lag: V(), walk: 0, amp: 0, near: 1, low: 0, due: 0, hide: false, // `hide`: the eye is at a scope, the hands are out of the picture
    camQ: new THREE.Quaternion(), eye: [0, 0, 0]};
  const rel = {from: new THREE.Matrix4(), to: new THREE.Matrix4(), t: 1, s: 0.18, a: {p: V(), q: new THREE.Quaternion()}, b: {p: V(), q: new THREE.Quaternion()}};
  const inv = new THREE.Quaternion(), P = V(), W = V(), Q = new THREE.Quaternion(), bW = V(), bQ = new THREE.Quaternion(), sc = V(), tmpM = new THREE.Matrix4();
  /** Is the other hand on the weapon that this one holds (a long one)? Then there is no arm for the wristband. */
  Object.defineProperty(rig, 'leftOn', {get: () => !!rig.held && !rig.two && !rig.sits && !!holdOf(rig.held.kind).left});
  rig.toCam = (sys, out = V()) => out.set(sys[0] - rig.eye[0], sys[1] - rig.eye[1], sys[2] - rig.eye[2]).applyQuaternion(inv.copy(rig.camQ).invert());

  /** What the hands hold now: {kind, group, data} or null; the thing keeps its place and slides into the grip. */
  rig.take = (h, slide = true) => {
    if (h) holdOf(h.kind, h.data);
    rig.held = h; rig.two = !!h && isTwo(h.kind);
    if (!h) return;
    gripMatrix(h.kind, rel.to);
    rel.s = rig.two ? 0.42 : 0.18;
    if (slide && h.group.parent) {
      // Where it is now, in the frame of the hand (or, in both hands, of the camera).
      h.group.updateWorldMatrix(true, false); root.updateMatrixWorld(true);
      tmpM.copy(root.matrixWorld).invert().multiply(h.group.matrixWorld);
      if (!rig.two) tmpM.premultiply(new THREE.Matrix4().copy(R.H).invert());
      rel.from.copy(tmpM); rel.t = 0;
    } else rel.t = 1;
    holder.add(h.group);
    h.group.position.set(0, 0, 0); h.group.quaternion.identity(); h.group.scale.set(1, 1, 1); h.group.visible = true;
  };
  /** The held thing's matrix in the root's frame. */
  const relNow = (target, out) => {
    if (rel.t >= 1) return out.copy(target);
    const k = easeIO(rel.t);
    rel.from.decompose(rel.a.p, rel.a.q, sc); target.decompose(rel.b.p, rel.b.q, W);
    sc.lerp(W, k);
    return out.compose(rel.a.p.lerp(rel.b.p, k), rel.a.q.slerp(rel.b.q, k), sc);
  };

  /** Start a movement: see `hands.mjs` for the fields. */
  rig.play = (m) => { const c = Object.assign(m, {t: 0, s: m.s ?? 0.45, at: m.at ?? 0.5, side: m.side ?? 1, ran: false, dead: false}); if (rig.cur && !rig.cur.ran && !rig.cur.dead) { rig.cur.dead = true; rig.cur.run?.(); rig.cur.end?.(); } rig.cur = c; return c; };
  rig.stop = () => { const c = rig.cur; if (c && !c.dead) { c.dead = true; rig.cur = null; c.end?.(); } };

  /** Clocks: the movement, the slide of the thing into the grip, the walk. */
  rig.step = (dt, walkSpeed, turn) => {
    rig.due += dt;
    rel.t = Math.min(1, rel.t + dt / rel.s);
    rig.amp += (Math.min(1, walkSpeed / 3) - rig.amp) * Math.min(1, dt * 6);
    rig.walk += dt * (walkSpeed > 0.2 ? 5.2 + walkSpeed * 0.9 : 0);
    rig.lag.x += (Math.max(-1, Math.min(1, turn[0])) * 0.030 - rig.lag.x) * Math.min(1, dt * 9);
    rig.lag.y += (Math.max(-1, Math.min(1, turn[1])) * 0.022 - rig.lag.y) * Math.min(1, dt * 9);
    const c = rig.cur;
    if (!c) return;
    c.t += dt;
    if (c.loop && c.t > c.at * c.s && c.loop()) c.t = Math.min(c.t, c.at * c.s + 1e-6);
    if (!c.ran && c.t >= c.at * c.s) { c.ran = true; c.run?.(); }
    c.step?.(clamp01(c.t / c.s), dt);
    if (c.t >= c.s && rig.cur === c) { rig.cur = null; c.dead = true; c.end?.(); }
  };

  const base = (arm, dt) => {
    // Where the hand is when nothing plays.
    arm.brace = null;
    const seat = arm.seat = rig.seat?.(arm.side) ?? null;
    const h = rig.held, left = arm.side < 0 && h && !rig.two && !rig.sits ? holdOf(h.kind).left : null, on = rig.show && !!h && (arm.side > 0 || rig.two || !!left);
    let b = HIDE;
    if (on && left) { bW.copy(left.w); bQ.copy(left.q); return on; } // a long weapon: the other hand works it (arms/held.mjs)
    if (on && !rig.two) b = rig.sits && h.data.slot === 'sling' ? UPRIGHT_LONG : restOf(h.kind);
    if (on && rig.two) {
      const T = touchOf(h.kind, h.data, carryPose(h.kind, h.data).m, arm.side);
      bW.copy(T.w); bQ.copy(T.q);
      return on;
    }
    bW.set(b.w[0] * arm.side, b.w[1], b.w[2]);
    if (arm.side > 0) bQ.copy(b.q); else mirrorQ(b.q, bQ);
    arm.brace = on ? null : seat ?? (rig.show ? rig.brace?.(arm.side) ?? null : null);
    if (arm.brace) { bW.lerp(arm.brace.w, arm.brace.k); bQ.slerp(arm.brace.q, arm.brace.k); }
    return on;
  };

  /** Put the arms and the thing for this picture. */
  rig.place = (eye, camQ, dt) => {
    rig.eye = eye; rig.camQ.copy(camQ);
    // The arms settle by the time that went by, not by the pictures that were drawn.
    dt = Math.max(dt ?? 0, rig.due); rig.due = 0;
    const c = rig.cur;
    let kWant = SMALL, any = false;
    const f = Math.min(1, dt * 14), bob = rig.amp * (rig.two ? 0.6 : 1), sink = easeIO(rig.low) * 0.56;
    for (const arm of [R, L]) {
      const on = base(arm, dt), br = arm.brace, mine = c && (c.both || c.side === arm.side) && (c.weight ? true : true);
      // Idle life: the walk, the lag behind a turn of the head, breath.
      const ph = rig.walk + (arm.side > 0 ? 0 : Math.PI);
      W.copy(bW);
      if (!br) { W.x += Math.sin(ph) * 0.0065 * bob - rig.lag.x; W.y += -Math.abs(Math.cos(ph)) * 0.011 * bob + rig.lag.y; W.z += Math.cos(ph) * 0.006 * bob; }
      if (on) W.y -= sink; // idle arms leave a device that the eyes work with
      Q.copy(bQ);
      let pose = on ? (arm.side < 0 && !rig.two && !rig.sits && holdOf(rig.held.kind).left?.pose) || poseOf(rig.held.kind, rig.held.data) : br ? br.pose : POSES.rest, fp = f, snap = !!br;
      if (br) kWant = Math.max(kWant, SMALL + (1 - SMALL) * Math.min(1, br.k * 1.6));
      if (mine) {
        const r = c.frame(arm, clamp01(c.t / c.s), {W, Q, pose, k: SMALL, on});
        if (r) { pose = r.pose ?? pose; kWant = Math.max(kWant, r.k ?? SMALL); fp = r.f ?? Math.min(1, dt * 26); snap = true; }
      }
      // Back to the grip of the seat by a way, not at once: something was in the hand a moment ago.
      arm.back = br && br === arm.seat && !mine ? Math.min(1, arm.back + dt / 0.24) : mine || br ? 1 : 0;
      const k = !snap ? f : arm.back < 1 ? Math.max(f, arm.back ** 2) : 1;
      if (arm.vis < 0.5 && !snap) { arm.w.copy(W); arm.q.copy(Q); }
      arm.w.lerp(W, k); arm.q.slerp(Q, k); arm.bend(pose, fp);
      const seen = on || !!mine || !!br || arm.w.y > -0.6;
      arm.vis = seen && rig.near > 0 && (rig.show || mine || arm.seat) ? 1 : 0;
      arm.mesh.visible = arm.vis > 0;
      any ||= arm.mesh.visible;
      if (arm.mesh.visible) arm.solve();
    }
    // Growing to full size follows the movement itself; back to small softly.
    rig.k = c || R.brace || L.brace ? kWant : rig.k + (SMALL - rig.k) * f;
    const h = rig.held;
    if (h) {
      const own = c?.thing?.(clamp01(c.t / c.s), holder.matrix);
      if (!own) {
        if (rig.two) { relNow(carryPose(h.kind, h.data).m, holder.matrix); holder.matrix.elements[12] -= rig.lag.x; holder.matrix.elements[13] += rig.lag.y - Math.abs(Math.cos(rig.walk)) * 0.009 * bob - sink; }
        else holder.matrix.multiplyMatrices(R.H, relNow(rel.to, tmpM));
      }
      holder.visible = own !== 'hide' && (rig.show || !!c);
      any ||= holder.visible;
    }
    root.visible = any && !rig.hide;
    root.position.set(0, 0, 0); root.quaternion.copy(camQ); root.scale.setScalar(rig.k);
    c?.placed?.(clamp01(c.t / c.s)); // what a movement draws in the hands besides the held thing
    root.updateMatrixWorld(true);
  };
  return rig;
}
export {V, handQ as makeHandQ, mirrorQ, PALM_Y, HIDE};
