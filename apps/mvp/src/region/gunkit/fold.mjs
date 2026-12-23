// A weapon folded and unfolded in the hands (ADR 0091): it is turned across
// the chest, the butt and the front half move one after the other on their
// own joints, each with a click at the end, a second and a half in all. The
// core counts that time (`gunkit_fold`, region/gunkit.rs) and says when it is
// done; what is drawn follows it. A folded one does not fire: the trigger
// unfolds it first, and so does the key that draws it from the back.
import * as THREE from 'three';
import {solid} from '../forge/kit.mjs';
import {holdOf, gripMatrix, restOf, grip, handQ, PALM_Y, POSES, easeIO} from '../hands/rig.mjs';
import {lieOf} from './things.mjs';
import {lookOf, jointed} from './shapes.mjs';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), ONE = V(1, 1, 1);
const cl = (x) => Math.max(0, Math.min(1, x));
const euler = (p, y, r) => new THREE.Quaternion().setFromEuler(new THREE.Euler(p, y, r, 'YXZ'));
/**
 * Where a weapon is held for the work (the eyes' frame: its grip and its
 * turn), what the left hand does and when: `L` = [share of the fold, point in
 * the weapon's axes, the joint it goes with, fingers, back of the hand (the
 * weapon's axes), radius it closes on (0: the open palm)]; `first` is where it
 * holds on while the butt moves, until the share `go`. `cues`: [share, sound
 * when it folds, sound when it unfolds].
 */
const WORK = {
  carbine: {
    p: [0.115, -0.185, -0.43], r: [0.40, 1.12, -0.16], in: [0.045, 0.01, 0.07],
    left: {p: [0, 0.03, -0.52], joint: 'front', f: [0.55, 0.42, -0.72], b: [-0.62, 0.78, -0.02], R: 0.035},
    cues: [[0.02, 'gkFree', 'gkLatch'], [0.30, 'gkLatch', 'gkFree'], [0.36, 'gkFree', 'gkLatch'], [0.40, 'gkSwing', null], [0.88, null, 'gkSwing'], [0.94, 'gkLatch', 'gkFree']],
  },
  smg: {
    p: [0.125, -0.175, -0.37], r: [0.34, 1.05, -0.14], in: [0.02, 0, 0.02],
    left: {p: [0, 0.03, -0.492], joint: 'slide', f: [0.18, 0.94, 0.02], b: [0, 0.06, -1], R: 0, go: 0.38, first: {p: [0, -0.046, -0.281], f: [0.46, 0.20, -0.86], b: [-0.88, 0.05, -0.46], R: 0.0185}},
    cues: [[0.02, 'gkFree', 'gkLatch'], [0.06, 'gkSwing', null], [0.44, null, 'gkSwing'], [0.50, 'gkLatch', 'gkFree'], [0.58, 'gkBarrel', null], [0.90, null, 'gkBarrel'], [0.96, 'gkLock', 'gkFree']],
  },
};
/** Seconds to bring it before the chest and back. */
const BRING = 0.24;
/** The carbine at the hip, as work/fight.mjs keeps it: [its grip, its turn], the camera's frame. */
export const CARBINE_HIP = [[0.15, -0.165, -0.34], [0, 0.05, 0]];

export function createFold(R) {
  const {g} = R, ctx = R.hands.ctx, {rig} = ctx, D = {forge: R.data.forge, kit: R.data.gunkit};
  const cache = new Map();
  const A = {id: null, kind: '', on: false, t: 0, s: 1.5, J: null, end: -1, w: 0, k: 0};
  let digit = -1e9, seen = null, since = 0, fresh = null, freshT = -1e9;
  const look = (d) => (d && D.forge.weapons[d.kind] ? lookOf(D, d) : null);
  const held = () => { const h = R.hands.held?.(); return h && D.forge.weapons[h.kind] ? h : null; };
  const folds = (d) => !!WORK[d.kind] && !!look(d)?.fold;
  /** The carbine that is up is drawn by work/fight.mjs, everything else by the hands. */
  const F = R.W?.fight, up = (h) => h.kind === 'carbine' && R.W.tool === 'carbine' && !!F?.model;

  // ---- the poses: the weapon's own axes in the eyes' frame
  const from = new THREE.Matrix4(), to = new THREE.Matrix4(), W = new THREE.Matrix4(), H = new THREE.Matrix4(), T = new THREE.Matrix4(), pa = V(), pb = V(), qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), sc = V();
  const rest = {w: [0, 0, 0], q: new THREE.Quaternion()}, lh = {w: V(), q: new THREE.Quaternion(), pose: null}, l0 = {w: V(), q: new THREE.Quaternion()}, lp = V(), wrist = V();
  /** The left hand on a point `m` of the weapon at (`pa`, `qa`), turned by `a` about the weapon's upright with its joint. */
  const lay = (h, m, a, out) => {
    out.q.copy(qa); if (a) out.q.multiply(qb.setFromAxisAngle(sc.set(0, 1, 0), a)); out.q.multiply(h.q ??= handQ(h.f, h.b));
    lp.set(0, h.R ? PALM_Y - h.R : PALM_Y, h.R ? -0.066 : -0.050).applyQuaternion(out.q);
    out.w.copy(m).applyQuaternion(qa).add(pa).sub(lp);
  };
  const fist = (kind, out) => gripMatrix(kind, out).multiply(lieOf(kind));
  /** Where it goes when the work is done: at the hip as its owner keeps it, or as any folded thing in the hand. */
  function home(kind, folded) {
    const hip = !folded && R.gunkit?.hip?.(kind);
    if (hip) return to.compose(pa.set(...hip[0]), euler(...hip[1]), ONE);
    const r = restOf(kind);
    return to.compose(pa.set(...r.w), r.q, ONE).multiply(fist(kind, T));
  }
  function start(h, on) {
    if (rig.cur || A.id) return true;
    const r = R.act('gunkit_fold', {thing: h.id, on}, null, 0);
    if (!r.ok) { R.sfx('ui', {kind: 'deny', gain: 0.3}); return true; }
    if (!r.s) return true;
    const L = look(h.data), key = L.key;
    if (!cache.has(key)) cache.set(key, jointed(D, h.data, solid()));
    // As it is in the hand now.
    if (up(h)) {
      const m = F.model.group; qa.copy(rig.camQ).invert();
      from.compose(pa.copy(m.position).applyQuaternion(qa), qb.copy(qa).multiply(m.quaternion), ONE);
      ctx.tools.low(); F.draw = F.aim = 0;
    } else from.copy(rig.R.H).multiply(fist(h.kind, T));
    Object.assign(A, {id: h.id, kind: h.kind, on, t: 0, s: r.s, J: cache.get(key), end: -1, w: 0, k: on ? 0 : 1});
    holdOf(h.kind).rest = null; // the pose of the end is asked for without ours
    g.toast = null;
    R.sfx('rustle', {gain: 0.16});
    return true;
  }
  function finish() {
    const h = held();
    if (A.J) { const u = A.J.root.parent?.userData?.thing; if (u?.body) u.body.visible = true; A.J.root.removeFromParent(); }
    const o = holdOf(A.kind); if (o.rest === rest) o.rest = null; if (o.left === lh) o.left = null;
    const open = h?.id === A.id && !A.on && !h.data.folded;
    if (open) { fresh = A.id; freshT = g.t; }
    A.id = null; A.J = null;
    if (open && h.kind === 'carbine') { if (F) F.draw = 1; ctx.tools.step(); } // it is up already
  }

  function pose() {
    const k0 = WORK[A.kind], n = A.J, joints = n.set(A.k), body = (A.on ? joints.stock : 1 - joints.stock);
    const p = k0.p, i = k0.in;
    // Folding, the butt goes in against the chest: the weapon comes back onto it a little and forward again.
    const press = Math.sin(Math.PI * cl(body)) * (A.kind === 'carbine' ? 1 : 0.6);
    pb.set(p[0] + i[0] * press, p[1] + i[1] * press, p[2] + i[2] * press);
    qb.copy(euler(k0.r[0] + 0.05 * press, k0.r[1] + 0.06 * joints.front - 0.10 * press, k0.r[2] - 0.05 * joints.front));
    if (A.end < 0) {
      from.decompose(pa, qa, sc);
      const w = easeIO(A.w); pa.lerp(pb, w); qa.slerp(qb, w); pa.y -= Math.sin(Math.PI * w) * 0.02;
    } else {
      home(A.kind, A.on).decompose(pa, qa, sc);
      const w = easeIO(1 - A.w); pb.lerp(pa, w); qb.slerp(qa, w); pa.copy(pb); qa.copy(qb);
    }
    W.compose(pa, qa, ONE);
    H.multiplyMatrices(W, fist(A.kind, T).invert()).decompose(wrist, rest.q, sc);
    rest.w[0] = wrist.x; rest.w[1] = wrist.y; rest.w[2] = wrist.z;
    const hold = holdOf(A.kind); hold.rest = rest;
    // The left hand goes with its joint; its turn follows a part of the way.
    const L = k0.left, s = joints[L.joint], near = L.first ? cl((A.k - L.go) / 0.16) : 1;
    lay(L, n.at(L.joint, L.p, A.k), L.joint === 'front' ? -Math.PI * s * 0.34 : 0, lh);
    lh.pose = L.R ? grip(L.R) : POSES.open;
    if (near < 1) {
      // On its grip until the butt has shut, then round to the muzzle.
      const w = easeIO(near);
      lay(L.first, pb.set(...L.first.p), 0, l0);
      lh.w.lerpVectors(l0.w, lh.w.clone(), w).x -= Math.sin(Math.PI * w) * 0.045; lh.q.copy(l0.q.slerp(lh.q, w));
      if (near < 0.3) lh.pose = grip(L.first.R);
    }
    hold.left = A.end < 0 ? (A.w > 0.25 ? lh : null) : null;
  }

  return {
    A, look, folds,
    /** Is this weapon now moving in its joints? */
    turning: (id) => A.id === id,
    /** It has just been unfolded: it is up already (arms/held.mjs). */
    ready: (id) => fresh === id && g.t - freshT < 0.5,
    press(code) {
      if (code === 'Digit1' || code === 'Digit2') digit = g.t;
      if (A.id) return ['Mouse0', 'Mouse2', 'KeyF', 'KeyG', 'KeyX', 'KeyQ', 'KeyR', 'KeyE', 'Digit1', 'Digit2'].includes(code);
      const h = held();
      if (!h || !ctx.free() || rig.cur || (R.W.tool && !up(h))) return false;
      const L = look(h.data);
      if (L.apart && ['Mouse0', 'Mouse2', 'KeyR', 'KeyF'].includes(code)) { if (R.hands.focus?.keys?.includes(code)) return false; R.toast('Оружие в разборе', 'соберите его на верстаке', 2.5); R.sfx('ui', {kind: 'deny', gain: 0.3}); return true; }
      if (h.data.folded && ['Mouse0', 'Mouse2', 'KeyF', 'KeyR'].includes(code)) { if (code === 'KeyF' && R.hands.focus?.keys?.includes(code)) return false; return start(h, false); }
      if (code === 'KeyF' && folds(h.data) && !R.hands.focus?.keys?.includes(code)) return start(h, true);
      return false;
    },
    prompt() {
      if (A.id) return A.end >= 0 ? null : [A.on ? 'Складываете оружие' : 'Раскладываете оружие', R.squares(cl(A.t / A.s))];
      const h = held();
      if (!h || !ctx.free() || rig.cur || R.hands.focus) return null;
      const L = look(h.data);
      if (h.data.folded && g.t - since < 9) return [`${h.data.name}: сложен`, 'F — разложить · G — убрать · X — положить'];
      if (L.apart && g.t - since < 9) return [`${h.data.name}: в разборе`, 'соберите на верстаке · G — убрать'];
      return null;
    },
    step(dt) {
      const h = held();
      if ((h?.id ?? null) !== seen) {
        seen = h?.id ?? null; since = g.t;
        // Drawn from the back to be used: it opens by itself.
        A.want = h?.data.folded && g.t - digit < 1.8 ? h.id : null;
      }
      if (A.want && h?.id === A.want && !rig.cur && !A.id && ctx.free()) { A.want = null; start(h, false); }
      if (!A.id) return;
      if (!h || h.id !== A.id || g.seated) { finish(); return; }
      A.t += dt;
      const was = A.k;
      if (A.end < 0) {
        A.w = Math.min(1, A.w + dt / BRING);
        const k = cl((A.t - BRING * 0.75) / (A.s - BRING * 0.95));
        A.k = A.on ? k : 1 - k;
        for (const [at, on, off] of WORK[A.kind].cues) if ((was < at) !== (A.k < at)) { const s = A.k > was ? on : off; if (s) R.sfx(s, {gain: 0.6}); }
        // Done when the core says so.
        if (A.t >= A.s && !!h.data.folded === A.on && !(R.st.gunkit?.turn)) { A.end = 0; A.w = 1; A.k = A.on ? 1 : 0; }
        else if (A.t > A.s + 0.6) { finish(); return; } // it was let go in the middle
      } else { A.end += dt; A.w = Math.max(0, 1 - A.end / BRING); if (A.end >= BRING + 0.08) { finish(); } }
    },
    /** Before the hands are drawn. */
    draw() {
      if (!A.id) return;
      const h = held(); if (!h || h.id !== A.id) return;
      const u = h.group.userData.thing, r = A.J.root;
      if (r.parent !== h.group) { h.group.add(r); r.matrixAutoUpdate = false; r.matrix.copy(lieOf(h.kind)); r.matrixWorldNeedsUpdate = true; }
      if (u?.body) u.body.visible = false;
      pose();
    },
  };
}
