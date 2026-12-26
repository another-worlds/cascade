// The machines' own things outside their machine, and the hands on them: a
// node of the pump on the shelf and on the palm, a parcel of the line on the
// floor and in both hands keep the very body they have inside (the hands'
// part draws every other thing by its kind, region/things.mjs). Full size
// where they lie, smaller in the hands, as the arms are. The hands reach for
// a thing, it comes into them from where it stood, and they set it down where
// it will stand; for a button, a wheel or a bolt they go to the very point.
import * as THREE from 'three';
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {placeMove} from './hands/moves.mjs';
import {carryPose, SMALL} from './hands/rig.mjs';
import {touchOf} from './hands/touch.mjs';
import {ease, clamp} from './machine.mjs';

const FORE = new THREE.Vector3(0, 0, 1);
const shells = new Map();
/** The shell of the outline where a thing of ours would stand (hands/ghost.mjs). */
function boxOf([w, h, d]) {
  const key = [w, h, d].join();
  if (!shells.has(key)) shells.set(key, new RoundedBoxGeometry(w, h, d, 2, Math.min(0.02, h * 0.2)).translate(0, h / 2, 0));
  return shells.get(key);
}

export function createCarry(R) {
  const makers = [];
  const worn = new WeakMap(); // the thing's group → what it wears
  const bright = new Map(); // a material → the same one lit under the dot
  let doing = false; // a thing is on its way to the hands or out of them
  let last = null; // the movement that takes or sets down: a second press waits for its end
  const hands = () => R.hands;
  const eye = () => R.game.camera().eye;

  function glow(m) {
    if (!bright.has(m)) { const b = m.clone(); if (b.emissive) { b.emissive.setHex(0x9fb8c8); b.emissiveIntensity = 0.22; } bright.set(m, b); }
    return bright.get(m);
  }
  function apply(w) {
    const q = w.small < 1 ? clamp((1 - w.k) / (1 - w.small)) : 0;
    w.inner.scale.setScalar(w.k);
    w.inner.position.set(0, w.mid * w.k + w.hold[1] * q, w.hold[2] * q);
  }
  /** The body of a thing of ours: made once, hung into the thing's own group. */
  function wear(e) {
    let w = worn.get(e.group);
    if (w !== undefined) return w;
    const m = e.data?.module;
    w = null;
    if (m && typeof m === 'object') for (const make of makers) { w = make(m, e.data); if (w) break; }
    if (w) {
      for (const c of e.group.children) c.visible = false;
      Object.assign(w, {mid: w.mid ?? 0, small: w.small ?? 1, hold: w.hold ?? [0, 0, 0], k: e.where === 'hand' ? w.small ?? 1 : 1, shown: -1, lit: false, laying: false});
      e.group.add(w.inner);
      if (w.size) { e.size = w.size; e.group.userData.thing.shape = boxOf(w.size); }
      apply(w);
    }
    worn.set(e.group, w);
    return w;
  }

  const moving = (H) => !!last && H?.rig?.cur === last;

  /**
   * The hand goes to a system point (or a function of one) and back. While the
   * right hand holds a thing the left one goes; `tool`: with the thing itself.
   */
  function hand(clip, target, {tool = false, ...o} = {}) {
    const H = hands();
    if (!H?.play || H.busy) return null;
    const full = !tool && H.held?.() && !H.rig?.two;
    return H.play(clip, {target, ...o, ...(full ? {two: false, side: -1} : {})});
  }
  /** The hand stays at the point while `on()` is true. */
  const stay = (target, on, o = {}) => hand('reach', target, {s: 0.5, at: 0.42, loop: on, ...o});

  /**
   * The hands go to the thing's foot `p` (system, turned by the quaternion
   * `q`), `act()` runs there; what it puts into the hands comes from there.
   */
  function grab({p, q, act, two = false, at = null}) {
    const H = hands();
    if (doing || moving(H)) return;
    const run = () => {
      doing = false;
      const r = act();
      if (!r?.ok || !H?.held) return;
      H.sync();
      const h = H.held();
      if (!h) return;
      const c = eye(), e = H.store.get(h.id), w = e && wear(e);
      H.store.root.add(h.group);
      h.group.position.set(p[0] - c[0], p[1] - c[1], p[2] - c[2]); h.group.quaternion.copy(q); h.group.scale.set(1, 1, 1);
      if (w) { w.k = 1; apply(w); }
      H.rig.take(h, true);
    };
    if (!H?.play || H.busy) { run(); return; }
    doing = true;
    last = H.play('take', {target: at ?? p, two, s: two ? 0.56 : 0.46, at: 0.42, run});
  }
  /** The held thing goes from the hands to its place `p`, `q`; `act()` runs when it stands there. */
  function lay({p, q, act}) {
    const H = hands(), h = H?.held?.();
    if (doing || moving(H)) return;
    if (!h || H.busy || !H.ctx) { act(); H?.sync?.(); return; }
    doing = true;
    const e = H.store.get(h.id), w = e && wear(e);
    if (w) w.laying = true;
    H.ctx.leanFor(p);
    last = H.rig.play(placeMove(H.rig, {kind: h.kind, data: h.data, release: true, s: 0.62, share: 0.5, to: () => ({p, q}), run: () => { doing = false; if (w) w.laying = false; act(); H.sync(); }}));
  }

  /** Both hands shake what they hold, three times there and back. */
  function shake(s = 0.9) {
    const H = hands(), h = H?.held?.();
    if (!h || !H.rig?.two || H.busy || doing) return false;
    const P = new THREE.Vector3(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), p1 = new THREE.Vector3(), q1 = new THREE.Quaternion(), m = new THREE.Matrix4();
    carryPose(h.kind, h.data).m.decompose(P, Q, S);
    const pose = (p) => {
      const w = Math.sqrt(Math.sin(Math.PI * clamp(p))), a = Math.sin(p * Math.PI * 6) * w;
      p1.copy(P); p1.x += a * 0.032; p1.y += w * 0.035 - Math.abs(a) * 0.012;
      return m.compose(p1, q1.setFromAxisAngle(FORE, -a * 0.14).multiply(Q), S);
    };
    H.rig.play({clip: 'shake', s, at: 0.5, both: true, side: 1,
      frame: (arm, p, x) => { const T = touchOf(h.kind, h.data, pose(p), arm.side); x.W.copy(T.w); x.Q.copy(T.q); return {pose: T.pose, k: SMALL}; },
      thing: (p, out) => { out.copy(pose(p)); return true; }});
    return true;
  }

  return {
    /** `make(module, data)` → {inner, small, mid, hold, size} or null. */
    body: (make) => makers.push(make),
    hand, stay, grab, lay, wear, shake,
    /** Where a thing of the world is drawn now (system), or null. */
    seenAt(id) {
      const e = id && hands()?.store?.get(id);
      if (!e || e.where !== 'world' || !e.group.parent) return null;
      const c = eye(), v = e.group.position;
      return [v.x + c[0], v.y + c[1], v.z + c[2]];
    },
    animate(dt) {
      const S = hands()?.store;
      if (!S) return;
      for (const e of S.all.values()) {
        const w = wear(e);
        if (!w) continue;
        w.k = ease(w.k, e.where === 'hand' && !w.laying ? w.small : 1, dt, 11);
        if (Math.abs(w.k - w.shown) > 1e-4) { w.shown = w.k; apply(w); }
        if (w.lit !== !!e.lit) { w.lit = !!e.lit; w.inner.traverse((o) => { if (!o.isMesh) return; o.userData.plain ??= o.material; o.material = w.lit ? glow(o.userData.plain) : o.userData.plain; }); }
      }
    },
  };
}
/** A plain copy of a drawn group: the same shapes and materials, its own place. */
export function copyOf(group) {
  const c = group.clone();
  c.visible = true; c.position.set(0, 0, 0); c.quaternion.identity(); c.scale.set(1, 1, 1);
  return c;
}
export const quat = (q) => new THREE.Quaternion(q[1], q[2], q[3], q[0]);
