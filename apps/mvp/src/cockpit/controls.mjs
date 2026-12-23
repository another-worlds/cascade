// What the hands and the feet hold, and what the body feels. The stick, the
// throttle and the pedals move with the input (and by themselves while the
// landing help flies). The head gives way to the acceleration by a few
// centimetres and at most two degrees, and trembles under the boost and at a
// hit; it never leaves the body (BODY-1).
import * as THREE from 'three';
import {UPPER_DECK} from '../ship.mjs';
import {MODE} from '../game/frames.mjs';
import {clamp, D2R} from '../game/math.mjs';
import {painter} from './geo.mjs';

const GRAPHITE = 0x2c3137, DARK = 0x14181b, METAL = 0x8d969c, ACCENT = 0xe8752a;
/** Metres and radians the head gives to one m/s². */
const GIVE = 0.0011, LEAN = 2 * D2R / 30;

export function createControls({game, view, C}) {
  const g = game.g, group = view.ship.group;
  const mat = new THREE.MeshStandardMaterial({vertexColors: true, roughness: 0.55, metalness: 0.1});
  const part = (name, geo, at) => { const m = new THREE.Mesh(geo, mat); m.name = `cockpit-${name}`; m.position.set(...at); group.add(m); return m; };
  const y0 = UPPER_DECK + 0.62;
  // The stick at the right hand: a boot, a shaft, a grip with its trigger.
  const stick = part('stick', painter()
    .cyl(DARK, 0.022, 0.05, 0.05, [0, 0.02, 0], undefined, 20)
    .cyl(METAL, 0.014, 0.016, 0.16, [0, 0.11, 0], undefined, 14)
    .slab(GRAPHITE, [0.044, 0.13, 0.056], [0, 0.235, -0.008], [0.18, 0, 0], 0.016)
    .slab(DARK, [0.058, 0.036, 0.062], [0, 0.302, -0.014], [0.18, 0, 0], 0.012)
    .box(ACCENT, [0.016, 0.026, 0.01], [0, 0.262, -0.044], [0.18, 0, 0])
    .cyl(ACCENT, 0.008, 0.008, 0.01, [0.012, 0.324, -0.016], undefined, 12)
    .build(), [0.56, y0, -5.58]);
  // The throttle at the left hand: a rail and a grip that slides on it.
  part('rail', painter()
    .slab(DARK, [0.075, 0.02, 0.26], [0, 0.012, 0], undefined, 0.008)
    .box(METAL, [0.012, 0.012, 0.22], [0, 0.026, 0]).build(), [-0.58, y0, -5.54]);
  const throttle = part('throttle', painter()
    .slab(GRAPHITE, [0.05, 0.07, 0.05], [0, 0.05, 0], undefined, 0.012)
    .slab(DARK, [0.1, 0.05, 0.06], [0, 0.1, 0], [0.3, 0, 0], 0.018)
    .box(ACCENT, [0.03, 0.008, 0.02], [0.02, 0.128, -0.006], [0.3, 0, 0]).build(), [-0.58, y0, -5.52]);
  const pedal = () => painter().slab(GRAPHITE, [0.12, 0.03, 0.24], [0, 0, 0], [0.5, 0, 0], 0.01)
    .box(METAL, [0.1, 0.006, 0.02], [0, 0.032, -0.05], [0.5, 0, 0]).box(METAL, [0.1, 0.006, 0.02], [0, 0.014, 0.02], [0.5, 0, 0]).build();
  const pedals = [-1, 1].map((x) => part(`pedal${x}`, pedal(), [x * 0.18, UPPER_DECK + 0.11, -6.05]));

  const now = {pitch: 0, yaw: 0, roll: 0, fwd: 0, side: 0, up: 0};
  const sway = {p: [0, 0, 0], v: [0, 0, 0], q: [1, 0, 0, 0], r: [0, 0, 0], rv: [0, 0, 0]};
  g.sway = sway;
  let jolt = 0, bump = 0, wasMode = null, sink = 0;

  /** A hit or a hard touch, 0…1. */
  function shake(k) { jolt = Math.max(jolt, k); }

  function step(dt) {
    if (dt <= 0) return;
    const S = game.ship, f = g.flight, F = C.flight;
    // The hands: 0.1 s behind the input.
    const k = 1 - Math.exp(-dt / 0.05), help = S.assist && g.seated;
    const want = {
      pitch: help ? S.w[0] * 1.4 : f[3], yaw: help ? S.w[1] * 1.4 : f[4], roll: help ? S.w[2] : f[5],
      fwd: help ? clamp(-F.v[2] / 60, -1, 1) : clamp(-f[2] * (0.75 + 0.25 * f[6]), -1, 1), side: f[0], up: f[1],
    };
    for (const n in now) now[n] += (clamp(g.seated ? want[n] : 0, -1, 1) - now[n]) * k;
    stick.rotation.set(-now.pitch * 12 * D2R, -now.roll * 9 * D2R, now.yaw * 12 * D2R);
    throttle.position.z = -5.52 - now.fwd * 0.06;
    throttle.rotation.set(-now.up * 9 * D2R, 0, -now.side * 11 * D2R);
    pedals[0].rotation.x = Math.max(0, now.roll) * 0.22; pedals[1].rotation.x = Math.max(0, -now.roll) * 0.22;

    // The touch of the ground: the legs take it, the body goes on down for a moment.
    if (S.mode !== MODE.landed) sink = Math.max(0, -F.vs);
    if (wasMode === MODE.flight && S.mode === MODE.landed) { bump = clamp(sink * 0.16, 0.06, 0.5); shake(clamp(sink / 8, 0.12, 0.8)); C.onTouch?.(sink); }
    wasMode = S.mode;

    // The head on its spring.
    const a = F.a, on = g.seated && S.mode !== MODE.travel;
    for (let i = 0; i < 3; i++) {
      const to = on ? clamp(-a[i] * GIVE, -0.035, 0.035) : 0;
      sway.v[i] += ((to - sway.p[i]) * 120 - sway.v[i] * 16) * dt;
      if (i === 1 && bump) { sway.v[1] -= bump; bump = 0; }
      sway.p[i] = clamp(sway.p[i] + sway.v[i] * dt, -0.045, 0.045);
    }
    const lean = [on ? clamp(-a[2] * LEAN, -2 * D2R, 2 * D2R) - S.w[0] * 0.012 : 0, on ? -S.w[1] * 0.014 : 0, on ? clamp(a[0] * LEAN, -2 * D2R, 2 * D2R) : 0];
    for (let i = 0; i < 3; i++) { sway.rv[i] += ((lean[i] - sway.r[i]) * 130 - sway.rv[i] * 17) * dt; sway.r[i] += sway.rv[i] * dt; }
    // The tremble: the engines under load, a hit.
    jolt = Math.max(0, jolt - dt * 2.6);
    const amp = (on ? (S.boosting ? 0.1 : 0.022 * Math.min(1, Math.abs(f[2]) + Math.abs(f[1]) + Math.abs(f[0]))) : 0) + jolt * jolt * 0.9;
    const t = g.t, n = (p, q) => (Math.sin(t * p) + 0.6 * Math.sin(t * p * 1.73 + q)) / 1.6 * amp * D2R;
    const x = sway.r[0] + n(61, 1), y = sway.r[1] + n(53, 2), z = sway.r[2] + n(47, 3) * 0.6;
    // A small rotation: the quaternion of its half angles.
    const l = 1 / Math.sqrt(1 + (x * x + y * y + z * z) / 4);
    sway.q[0] = l; sway.q[1] = x / 2 * l; sway.q[2] = y / 2 * l; sway.q[3] = z / 2 * l;
  }
  return {step, shake, sway, now, stick, throttle, pedals};
}
