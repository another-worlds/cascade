// The free mouse of one who is down at a broken unit (the slice's work cursor,
// docs/design/tactile-slice.md, «The mouse»; ADR 0097). The right button lets
// the look stand and the dot go: it moves over a still picture, and the view
// drifts a little after it. The picture is chosen so that what is mended and
// the instrument beside it are both whole in it, whatever the window: the eyes
// draw back a little and the view is as wide as that takes. The left button
// works as E does (one clicks with a cursor). The same button brings the usual look back; the choice is
// kept for the next unit. Whoever is on a knee calls `frame` every step.
import * as THREE from 'three';
import {qYawPitch} from '../../game/math.mjs';

const PI = Math.PI, DEG = PI / 180, clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), wrap = (a) => a - 2 * PI * Math.round(a / (2 * PI));
/** The drift of the view at the edge, radians; the widest and the narrowest view, degrees; how much of the half of the window is used; how far the eyes may draw back, aside and up, m. */
const SWAY = 3.4 * DEG, WIDE = 92, CLOSE = 46, USED = 0.94, BACK = [0, 0.1, 0.2, 0.3, 0.42, 0.6], ASIDE = [0, -0.12, 0.12, -0.24, 0.24, -0.36, 0.36], UP = [0, 0.1, 0.2];

/** The outermost points of what is drawn under `roots`, in the frame of `base`. */
export function outline(roots, base) {
  const pts = [], v = new THREE.Vector3(), m = new THREE.Matrix4(); base.updateWorldMatrix(true, false);
  const inv = base.matrixWorld.clone().invert();
  for (const root of roots) {
    root.updateWorldMatrix(true, true);
    root.traverse((o) => {
      if (!o.isMesh || !o.geometry.attributes.position?.count) return;
      for (let q = o; q; q = q.parent) if (!q.visible) return;
      if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
      const {min, max} = o.geometry.boundingBox; m.multiplyMatrices(inv, o.matrixWorld);
      for (let i = 0; i < 8; i++) pts.push(v.set(i & 1 ? max.x : min.x, i & 2 ? max.y : min.y, i & 4 ? max.z : min.z).applyMatrix4(m).toArray());
    });
  }
  const far = new Set();
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let c = -1; c <= 1; c++) {
    let best = null, d1 = -1e9;
    if (a || b || c) for (const p of pts) { const d = p[0] * a + p[1] * b + p[2] * c; if (d > d1) { d1 = d; best = p; } }
    if (best) far.add(best);
  }
  return [...far];
}

export function createFree(R) {
  const {g} = R, S = {want: false, x: 0, y: 0, px: 0, py: 0, seen: -9, held: -9, plan: null, back: false, pin: null, pinT: 0, click: false}, v = new THREE.Vector3(), q0 = new THREE.Quaternion();
  const cam = () => R.view?.camera, offered = () => g.t - S.seen < 0.2 && !!g.pose, on = () => S.want && offered();
  const lens = () => { const c = cam(), t = Math.tan((c?.fov ?? 75) * DEG / 2); return [t * (c?.aspect ?? 16 / 9), t]; };
  /** Where a system point is on the picture: −1…1 to the right and up. */
  function onView(p) {
    const c = R.game.camera(), [h, w] = lens(); v.set(p[0] - c.eye[0], p[1] - c.eye[1], p[2] - c.eye[2]).applyQuaternion(q0.copy(c.q).invert());
    return v.z < -0.02 ? [v.x / -v.z / h, v.y / -v.z / w] : null;
  }
  /** How wide the view must be for all of `pts` from the eye `e`: {yaw, pitch, need: the tangent of half its height}. */
  function look(e, pts, aspect) {
    // The middle of all the ways to them first: a case on the ground may stand almost under the eyes.
    const m = [0, 0, 0]; for (const p of pts) { const l = Math.hypot(p[0] - e[0], p[1] - e[1], p[2] - e[2]) || 1; for (let i = 0; i < 3; i++) m[i] += (p[i] - e[i]) / l; }
    let yaw = Math.atan2(-m[0], -m[2]), pitch = Math.atan2(m[1], Math.hypot(m[0], m[2])), need = 0;
    for (let i = 0; i < 8; i++) {
      const q = qYawPitch(yaw, pitch), k = q0.set(q[1], q[2], q[3], q[0]).clone().invert(); let l = 1e9, r = -1e9, d = 1e9, u = -1e9;
      for (const p of pts) { v.set(p[0] - e[0], p[1] - e[1], p[2] - e[2]).applyQuaternion(k); if (v.z > -0.05) return {yaw, pitch, need: 9}; const x = v.x / -v.z, y = v.y / -v.z; l = Math.min(l, x); r = Math.max(r, x); d = Math.min(d, y); u = Math.max(u, y); }
      need = Math.max(u, -d, r / aspect, -l / aspect);
      // The eyes turn to the middle of what they see.
      if (i < 7) { v.set((l + r) / 2, (d + u) / 2, -1).applyQuaternion(k.invert()); yaw = Math.atan2(-v.x, -v.z); pitch = Math.atan2(v.y, Math.hypot(v.x, v.z)); }
    }
    return {yaw, pitch, need};
  }
  /** The eye and the look from which everything is seen best: near, but whole. */
  function plan(key, home, pts) {
    const aspect = cam()?.aspect ?? 16 / 9, L = pts.map((p) => g.frame.toLocal(p)), mid = [0, 1, 2].map((i) => (Math.min(...L.map((p) => p[i])) + Math.max(...L.map((p) => p[i]))) / 2);
    const fx = mid[0] - home[0], fz = mid[2] - home[2], l = Math.hypot(fx, fz) || 1, f = [fx / l, fz / l]; let best = null;
    for (const b of BACK) for (const s of ASIDE) for (const u of UP) {
      const eye = [home[0] - f[0] * b - f[1] * s, home[1] + u, home[2] - f[1] * b + f[0] * s], w = look(eye, L, aspect);
      const half = (w.need + SWAY) / USED, cost = Math.max(half, Math.tan(CLOSE * DEG / 2)) + b * 0.45 + Math.abs(s) * 0.35 + u * 0.4;
      if (!best || cost < best.cost) best = {...w, eye, cost, fov: clamp(2 * Math.atan(half) / DEG, CLOSE, WIDE)};
    }
    return {...best, key, n: pts.length, aspect, home: home.slice(), t: g.t};
  }
  return {
    get on() { return on(); }, get offered() { return offered(); }, get x() { return S.x; }, get y() { return S.y; }, get plan() { return S.plan; }, onView,
    /** A step on the knee: `key` names what is looked at, `home` is where the knee holds the eyes (of the frame), `pts` what must be seen whole (system points). True while the mouse is free: then the look and the width of the view are its own. */
    frame({key, home, pts}, dt) {
      S.seen = g.t;
      const e = g.pose?.eye, k = 1 - Math.exp(-dt * 6);
      if (!e) return false;
      if (!S.want) {
        if (S.back) { let d = 0; for (let i = 0; i < 3; i++) { e[i] += (home[i] - e[i]) * k; d += Math.abs(home[i] - e[i]); } if (d < 0.003) S.back = false; }
        S.plan = null; return false;
      }
      // Who moves on the knee takes the picture along; it is chosen anew now and then.
      const moved = S.plan ? Math.hypot(home[0] - S.plan.home[0], home[1] - S.plan.home[1], home[2] - S.plan.home[2]) : 0;
      if (S.plan?.key !== key || S.plan.n !== pts.length || Math.abs(S.plan.aspect - (cam()?.aspect ?? 16 / 9)) > 0.01 || (moved > 0.02 && g.t - S.plan.t > 0.25)) S.plan = plan(key, home, pts);
      const P = S.plan, turn = 2 * Math.atan2(g.pose.q[2], g.pose.q[0]), yaw = wrap(P.yaw - turn) - S.x * SWAY, pitch = P.pitch + S.y * SWAY; S.back = true;
      for (let i = 0; i < 3; i++) e[i] += (P.eye[i] + home[i] - P.home[i] - e[i]) * k;
      g.head.yaw += (yaw - g.head.yaw) * k; g.head.pitch += (pitch - g.head.pitch) * k;
      const base = g.fovBase ?? 75; g.fovAdd = (g.fovAdd ?? 0) + (P.fov - base - (g.fovAdd ?? 0)) * k;
      // While the picture opens the dot stays on what it was on.
      if (S.pin && (S.pinT -= dt) > 0) { const w = onView(S.pin); if (w) { S.x = clamp(w[0], -0.98, 0.98); S.y = clamp(w[1], -0.98, 0.98); } } else S.pin = null;
      return true;
    },
    toggle() {
      if (g.t - S.held < 0.15) return;
      if (!S.want) { const {eye, dir} = R.eyeDir(), d = R.lookAt?.() ?? 0.9; S.pin = eye.map((c, i) => c + dir[i] * d); S.pinT = 0.7; S.x = S.y = 0; }
      S.want = !S.want; S.px = S.py = 0; R.sfx('ui', {kind: 'select', gain: 0.25});
    },
    /** The mouse, pixels: true when it was the dot's. */
    look(dx, dy, sens = 1) {
      if (!on()) return false;
      S.px += dx * sens; S.py -= dy * sens;
      if (g.t - S.held < 0.15) return true; // the hand has it
      S.pin = null; S.x = clamp(S.x + dx * sens * 2 / (globalThis.innerWidth || 1600), -0.98, 0.98); S.y = clamp(S.y - dy * sens * 2 / (globalThis.innerHeight || 900), -0.98, 0.98);
      return true;
    },
    /** What the mouse did since the last step, for the hand that holds a handle: pixels to the right and up. */
    take() { const w = [S.px, S.py]; S.px = S.py = 0; S.held = g.t; S.pin = null; return w; },
    /** The dot goes with the hand at `p`. */
    to(p, dt) { const w = p && onView(p), k = 1 - Math.exp(-dt * 9); if (w) { S.x += (clamp(w[0], -0.98, 0.98) - S.x) * k; S.y += (clamp(w[1], -0.98, 0.98) - S.y) * k; } },
    /** The way of the dot from the eyes, the camera's turn being `q`: null when it is in the middle as always. */
    ray(q) { if (!on()) return null; const [h, w] = lens(); return new THREE.Vector3(S.x * h, S.y * w, -1).normalize().applyQuaternion(q); },
    /** The buttons: the right one frees the dot, the left one is E then. Returns the key it stands for, true when it is done, or null. */
    press(code) {
      if (code === 'Mouse2' && offered()) { this.toggle(); return true; }
      if (code !== 'Mouse0' || !on()) return null;
      S.click = true; g.keys.add('KeyE'); return 'KeyE';
    },
    release(code) { if (code !== 'Mouse0' || !S.click) return null; S.click = false; g.keys.delete('KeyE'); return 'KeyE'; },
    /** For the line of the visor. */
    get hint() { return !offered() || g.t - S.held < 0.15 ? '' : S.want ? 'ПКМ — обычный взгляд' : 'ПКМ — свободная мышь'; },
  };
}
