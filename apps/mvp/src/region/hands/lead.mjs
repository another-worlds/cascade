// A motion that the hand leads: while E is held the mouse moves the handle and
// not the look, and the eyes go after the hand, a little behind. For whoever
// is down on one knee (gunkit/knee.mjs): the cooler (diag/module.mjs), the
// jack at the roadside (squads/jack.mjs).
import {dist} from '../../game/math.mjs';

/** Radians of a look per pixel; pixels of the mouse for a metre of the hand's way, the least and the most for one motion. */
const MOUSE = 0.0022, PX = 1100, LEAST = 170, MOST = 430;
const PI = Math.PI, clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), wrap = (a) => a - 2 * PI * Math.round(a / (2 * PI));

/**
 * The free hand on a spot that moves: it goes from one handle to the next
 * while the work lasts and leaves when it is over (diag/loose.mjs,
 * squads/jack.mjs). `to(spot, on, grab)`: it stays at `spot()` while `on()`.
 */
export function createReach(R) {
  const arm = {side: 1, clip: null, from: null, k: 1, last: null, spot: null, on: null}, ease = (k) => k * k * (3 - 2 * k);
  function at() {
    const p = arm.on() ? arm.spot() : null;
    if (!p) return arm.last;
    if (arm.k < 1 && arm.from) { const e = ease(arm.k); for (let i = 0; i < 3; i++) p[i] = arm.from[i] + (p[i] - arm.from[i]) * e; }
    return (arm.last = p);
  }
  return {
    to(spot, on, grab = 0.016) {
      const p = spot(), side = R.hands.held() ? -1 : 1, c = arm.clip;
      if (!p) return;
      const goes = c && !c.dead && c.t < c.at * c.s + 0.04 && arm.side === side && arm.last && dist(arm.last, p) < 0.9;
      Object.assign(arm, {spot, on, side, from: goes ? arm.last : null, k: goes ? 0 : 1});
      if (goes) return;
      arm.last = p;
      arm.clip = R.hands.play('hold', {target: at, s: 0.8, at: 0.45, side, grab, loop: () => arm.on()});
    },
    step(dt) { arm.k = Math.min(1, arm.k + dt / 0.18); },
  };
}

export function createLead(R) {
  const {g} = R, spin = (q) => 2 * Math.atan2(q[2], q[0]);
  /** Where a point is for the eyes on the knee: [yaw, pitch, distance]. */
  function view(p) { const a = g.frame.toLocal(p), e = g.pose.eye, dx = e[0] - a[0], dz = e[2] - a[2], flat = Math.hypot(dx, dz); return [wrap(Math.atan2(dx, dz) - spin(g.pose.q)), Math.atan2(a[1] - e[1], flat), Math.hypot(flat, a[1] - e[1])]; }
  /** The way from one to the other on the view, one long: right and up; what goes along the look only: away is up, to oneself is down. */
  function toward(a, b) {
    const m = (a[2] + b[2]) / 2, x = -wrap(b[0] - a[0]) * m * Math.cos(a[1]), z = b[2] - a[2]; let y = (b[1] - a[1]) * m;
    if (Math.hypot(x, y) < 0.35 * Math.hypot(x, y, z)) y += z;
    const l = Math.hypot(x, y);
    return l < 1e-5 ? null : [x / l, y / l];
  }
  return {
    /** From here on the mouse is the hand's. */
    hold(a) { if (R.free.on) R.free.take(); a.yaw = g.head.yaw; a.pitch = g.head.pitch; return a; },
    /** `a`: aim(p) → where the hand is at a share of the way, min: seconds at the quickest, limit: how far it yields, along: the way of the mouse when it is not the hand's own, travel: pixels. */
    begin(a) {
      Object.assign(a, {p: 0, want: 0, v: 0, limit: a.limit ?? 1}); this.hold(a);
      const pts = [0, 0.25, 0.5, 0.75, 1].map(a.aim); let way = 0;
      for (let i = 1; i < pts.length; i++) way += dist(pts[i], pts[i - 1]);
      a.travel ??= clamp(way * PX, LEAST, MOST); a.chord = a.along ?? toward(view(pts[0]), view(pts[4])) ?? [0, 1]; a.tan = a.chord;
      return a;
    },
    /** What the mouse did since the last step, pixels: right, up. */
    moved: (a) => R.free.on ? R.free.take() : [-(g.head.yaw - a.yaw) / MOUSE, (g.head.pitch - a.pitch) / MOUSE],
    /** One step of the way under the hand. */
    push(a, [mx, my], dt) {
      if (!a.along) { const p0 = Math.min(a.p, 0.94); a.tan = toward(view(a.aim(p0)), view(a.aim(p0 + 0.06))) ?? a.tan; }
      // Along the way as it is here, or simply to where it ends: both are right. Where they part, the arrow on the visor (the end) is right.
      const d1 = mx * a.tan[0] + my * a.tan[1], d2 = mx * a.chord[0] + my * a.chord[1], one = a.tan[0] * a.chord[0] + a.tan[1] * a.chord[1] > 0.2, d = one && Math.abs(d1) > Math.abs(d2) ? d1 : d2;
      a.want = clamp(a.want + d / a.travel, 0, Math.min(1, a.p + 0.4)); a.p += clamp(Math.min(a.want, a.limit) - a.p, -dt / a.min, dt / a.min);
    },
    /** The eyes go with the hand at `at`, a little behind. */
    follow(a, at, dt) {
      if (R.free.on) { R.free.to(at, dt); return; } // the picture stands, the dot goes with the hand
      const t = view(at), k = (1 - Math.exp(-dt * 3.2)) * 0.8;
      a.yaw = clamp(a.yaw + wrap(t[0] - a.yaw) * k, -1.35, 1.35); a.pitch = clamp(a.pitch + (t[1] - a.pitch) * k, -1.3, 0.95); this.back(a);
    },
    /** The mouse of a hand that lets go was not a look round. */
    back(a) { if (!R.free.on) { g.head.yaw = a.yaw; g.head.pitch = a.pitch; } },
  };
}
