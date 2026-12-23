// How a broken unit shows itself from outside while it is shut, each kind in
// its own way: the battery smokes and crackles, a hub throws sparks, the
// drive block breathes black, the radiator steams and drips, the control unit
// spits short sparks, the gun's ring throws them in a fan, the steering
// leaves drops of oil. The bent shape itself is in the mechanism (`hurt`).
import {C, Kit, PI, once, pull, lerp, clamp} from './common.mjs';

/** kind → what flies: `rate` grains a second or `n` of them every […] seconds, `up` and `out` in m/s. */
const LOOK = {
  battery: [{at: 'smoke', kind: 'smoke', rate: 5, size: 0.13, life: 1.5, up: 0.55, out: 0.25, spread: 0.10}, {at: 'spark', kind: 'spark', every: [1.4, 3.2], n: 7, size: 0.02, life: 0.5, up: 0.7, out: 1.3, spread: 1.0, sound: 'forgeSpark'}],
  wheel: [{at: 'spark', kind: 'spark', every: [1.8, 3.6], n: 6, size: 0.02, life: 0.55, up: 0.1, out: 0.9, spread: 1.2, sound: 'forgeSpark', drive: 5}, {at: 'smoke', kind: 'smoke', rate: 2, size: 0.09, life: 1.1, up: 0.5, out: 0.15, spread: 0.08}],
  motor: [{at: 'smoke', kind: 'smoke', rate: 10, size: 0.2, life: 2.0, up: 0.8, out: 0.35, spread: 0.16}, {at: 'spark', kind: 'ember', every: [2.5, 5], n: 5, size: 0.022, life: 0.9, up: 0.9, out: 0.5, spread: 0.7}],
  cooler: [{at: 'smoke', kind: 'steam', rate: 11, size: 0.15, life: 1.2, up: 1.0, out: 0.7, spread: 0.16}, {at: 'spark', kind: 'water', rate: 5, size: 0.016, life: 0.9, up: -0.1, out: 0.12, spread: 0.10}],
  computer: [{at: 'spark', kind: 'spark', every: [0.9, 2.6], n: 4, size: 0.014, life: 0.3, up: 0.9, out: 0.4, spread: 0.9, sound: 'forgeSpark'}, {at: 'smoke', kind: 'smoke', rate: 1.6, size: 0.07, life: 0.9, up: 0.4, out: 0.05, spread: 0.05}],
  gun: [{at: 'spark', kind: 'spark', every: [1.1, 2.4], n: 9, size: 0.02, life: 0.5, up: 0.2, out: 1.6, spread: 0.8, sound: 'forgeSpark'}, {at: 'smoke', kind: 'smoke', rate: 2.4, size: 0.1, life: 1.2, up: 0.6, out: 0.1, spread: 0.08}],
  steer: [{at: 'spark', kind: 'smoke', rate: 4, size: 0.018, life: 1.0, up: -0.05, out: 0.08, spread: 0.07}, {at: 'smoke', kind: 'steam', every: [2.4, 4.4], n: 4, size: 0.07, life: 0.7, up: 0.3, out: 0.9, spread: 0.3, sound: 'nodeOil'}],
};

export function createSigns(R) {
  const rnd = Math.random;
  /**
   * One mechanism's signs. `x`: {kind, rig, d: metres to the eyes, speed, vel,
   * signs}, `sys(p)`: a point of the mechanism in the system frame.
   */
  function step(x, r, dt, sys) {
    const all = LOOK[x.kind];
    if (!all || x.d > 34 || !R.dust?.emit) return;
    const S = x.signs ??= all.map(() => 0.3 + rnd()), sick = clamp(1.25 - (r.health ?? 50) / 60, 0.25, 1), near = x.d < 16 ? 1 : 0.5;
    for (let i = 0; i < all.length; i++) {
      const e = all[i];
      S[i] -= dt * (e.rate ? e.rate * sick * near : 1) * (x.speed > 1 && e.drive ? e.drive : 1);
      if (S[i] > 0) continue;
      S[i] = e.rate ? 1 : lerp(e.every[0], e.every[1], rnd()) * (1.7 - sick * 0.7);
      const p = x.rig[e.at], zero = sys([0, 0, 0]), o = sys([0, 0, 1]), u = sys([0, 1, 0]), at = sys([p[0] + (rnd() - 0.5) * 0.08, p[1] + (rnd() - 0.5) * 0.03, p[2] + 0.02]);
      if (!o || !u || !at || !zero) return;
      const k = 1 / x.rig.s, v = [0, 1, 2].map((j) => ((o[j] - zero[j]) * e.out + (u[j] - zero[j]) * e.up) * k + (x.vel?.[j] ?? 0) * 0.8);
      R.dust.emit({p: at, v, n: e.n ?? 1, spread: e.spread, size: e.size, life: e.life, kind: e.kind});
      if (e.sound && x.d < 9) R.sfx(e.sound, {gain: 0.2, at});
    }
  }
  /** The moment of the blow: all of it at once. */
  function burst(x, sys) {
    const p = sys(x.rig.spark), o = sys([0, 0.2, 1]), z = sys([0, 0, 0]);
    if (!p || !o || !z || !R.dust?.emit) return;
    const v = [0, 1, 2].map((i) => (o[i] - z[i]) / x.rig.s * 1.8);
    R.dust.emit({p, v, n: 16, spread: 1.6, size: 0.022, life: 0.7, kind: 'spark'});
    R.dust.emit({p, v: v.map((q) => q * 0.4), n: 6, spread: 0.35, size: 0.2, life: 1.2, kind: x.kind === 'cooler' || x.kind === 'steer' ? 'steam' : 'smoke'});
  }
  return {step, burst};
}

/** Tape over a shut mechanism: one band round its front, half `w` wide, `d` deep. */
export const bandGeo = (w, d) => once(`node:band:${w}:${d}`, () => {
  const k = new Kit(), side = (o) => [[-w - o, 0], [-w - o, d * 0.55], [-w * 0.86 - o * 0.7, d * 0.93 + o * 0.7], [-w * 0.5, d + o], [0, d * 1.03 + o], [w * 0.5, d + o], [w * 0.86 + o * 0.7, d * 0.93 + o * 0.7], [w + o, d * 0.55], [w + o, 0]];
  // Drawn as seen from above (x, z), pulled out along y.
  const lay = (wide, o, y, paint) => k.add(pull([...side(o), ...side(0).reverse()], wide, Math.min(0.0008, o * 0.3)), paint, {r: [PI / 2, 0, 0], p: [0, y, 0]});
  lay(0.048, 0.0035, 0, {c: 0xc3c8cc, r: 0.32, m: 0.7});
  for (const s of [-1, 1]) lay(0.004, 0.0044, s * 0.02, C.orange);
  return k.merge();
});
