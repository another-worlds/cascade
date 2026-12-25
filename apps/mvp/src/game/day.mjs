// The day of the demo is two hours long (Alex, 2026-12-25: «Длину дня. Давай 2
// часа»; docs/world/day.md): the clock, the light and the shifts go twelve times
// quicker, trips and hands do not. The core counts the same day (region/day.rs).
// The district lies near the pole of its moon: the sun is three degrees over
// the ground there and in a day it goes round the horizon, a little higher at
// noon than at midnight, so there is no black night. Only near the moon: over the
// city and the station it stands where it stood.
import {R_M} from './frames.mjs';
import {SUN_DIR} from '../sky.mjs';

export const DAY_S = 7200, START_H = 7.5;
/** So many hours of the clock have gone by when the world is `t` seconds old, from midnight of the first day. */
export const hours = (t) => START_H + (t || 0) / DAY_S * 24;
export const hourOf = (t) => ((hours(t) % 24) + 24) % 24;

/** The sun as it is seen now, a unit vector of the system frame: one array for whoever needs it. */
export const SUN_NOW = SUN_DIR.map((v) => v / Math.hypot(...SUN_DIR));
const HIGH = 1.6 * Math.PI / 180; // how much higher at noon than on the average
const NEAR = R_M + 40_000, FAR = R_M + 400_000;
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], unit = (a) => { const l = Math.hypot(...a) || 1; return a.map((v) => v / l); };
let base = null, up = null, side = null, flat = null, high = 0;
/** pole: the way up at the settlement. */
export function dayOf(pole) {
  base = unit(SUN_DIR); up = unit(pole); high = Math.asin(dot(base, up));
  flat = unit(base.map((v, i) => v - up[i] * dot(base, up)));
  side = [up[1] * flat[2] - up[2] * flat[1], up[2] * flat[0] - up[0] * flat[2], up[0] * flat[1] - up[1] * flat[0]];
}
/** Move the sun: t of the world, d the eyes' metres from the moon's middle. True when it has moved. */
export function turnSun(t, d) {
  if (!up) return false;
  const k = Math.max(0, Math.min(1, (FAR - d) / (FAR - NEAR))), H = (h) => Math.cos((h - 12) / 12 * Math.PI);
  let S = base;
  if (k > 0) {
    // Four times a second is enough, and a still picture stays still.
    const q = Math.floor((t || 0) * 4) / 4, a = q / DAY_S * 2 * Math.PI, e = high + HIGH * (H(hourOf(q)) - H(START_H)), w = k * k * (3 - 2 * k);
    const s = [0, 1, 2].map((i) => (flat[i] * Math.cos(a) + side[i] * Math.sin(a)) * Math.cos(e) + up[i] * Math.sin(e));
    S = w >= 1 ? s : unit(base.map((v, i) => v + (s[i] - v) * w));
  }
  if (Math.abs(S[0] - SUN_NOW[0]) + Math.abs(S[1] - SUN_NOW[1]) + Math.abs(S[2] - SUN_NOW[2]) < 1e-7) return false;
  for (let i = 0; i < 3; i++) SUN_NOW[i] = S[i];
  return true;
}
