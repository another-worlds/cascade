// Small things on the move: a cup that a thrown bottle knocks off the table, a
// ration that a shot throws, a bottle under a foot. The core has worked out
// the whole way (toss.rs, the facts `thing_fly` and `thing_shot`), so everybody
// sees the same; here it is shown at the same time, with a sound for every
// touch: a clink off a wall, a knock on the floor, the last roll.
import {dist, mad, sub, dot, norm, scale} from '../../game/math.mjs';

/** How far such a sound is heard, m. */
const HEARD = 26;

export function createToss(R) {
  const {g} = R, due = [];
  const store = () => R.hands.store;
  const up = () => R.game.frameUp(g.frame);
  /** The touches of a way: where the speed across it turns at once. */
  function touches(path, dt, u = up()) {
    const out = [];
    let was = null;
    for (let i = 1; i < path.length; i++) {
      const v = scale(sub(path[i], path[i - 1]), 1 / dt);
      if (was) {
        const j = dist(v, was), fell = -dot(was, u);
        // Gravity alone changes the speed by a few centimetres a second at every step.
        if (j > 0.55) { const t = (i - 1) * dt, l = out[out.length - 1]; if (!l || t - l.t > 0.09) out.push({t, at: path[i - 1], k: Math.min(1, j / 4), floor: fell > 0.3}); }
      }
      was = v;
    }
    return out;
  }
  /** The sounds of a way that begins in `wait` seconds; what ran out of the cup splashes at the first knock. `f`: the way is in this frame's own metres (a ship). */
  function sounds(id, path, dt, wait = 0, spilled = 0, f = null) {
    const e = store().get(id), kind = e?.kind, eye = f ? f.toLocal(R.game.eyeWorld()) : R.game.eyeWorld(), last = path[path.length - 1];
    if (dist(last, eye) > HEARD && dist(path[0], eye) > HEARD) return;
    const all = touches(path, dt, f ? [0, 1, 0] : undefined);
    if (!all.length) all.push({t: Math.max(0, (path.length - 2) * dt), at: last, k: 0.25, floor: true});
    for (const [i, x] of all.slice(0, 5).entries()) due.push({t: wait + x.t, at: x.at, f, kind, k: x.k * 0.8 ** i, wet: i === 0 ? spilled : 0});
    // What is round rolls to its rest.
    if (['bottle', 'canteen', 'can', 'cup', 'air', 'medpen', 'extinguisher'].includes(kind) && path.length > 12) due.push({t: wait + (path.length - 7) * dt, at: last, f, kind, k: 0.16, roll: true});
  }
  return {
    sounds,
    step(dt) {
      for (let i = due.length - 1; i >= 0; i--) {
        const s = due[i];
        if ((s.t -= dt) > 0) continue;
        due.splice(i, 1);
        const at = s.f ? s.f.toSys(s.at) : s.at;
        if (s.roll) { R.sfx('daily_roll', {gain: 0.5, at}); continue; }
        R.sfx('hand_set', {kind: s.kind, gain: 0.35 + 0.65 * s.k, at});
        if (s.wet > 0) { R.sfx('daily_splash', {gain: 0.55, at}); R.dust?.emit({p: mad(at, up(), 0.05), v: scale(up(), 0.7), n: 9, spread: 0.5, size: 0.05, life: 0.5, kind: 'foam', jitter: 0.03}); }
      }
    },
    fact(f) {
      const d = f.data ?? f;
      if (f.kind === 'thing_fly') {
        const e = store().get(d.thing);
        if (!e || !d.path?.length) return;
        store().fly(d.thing, d.path, d.dt, null, {wait: d.wait ?? 0, stay: true, spin: 4 + (d.path.length % 7)});
        sounds(d.thing, d.path, d.dt, d.wait ?? 0, d.spilled_ml ?? 0);
        if (d.by !== 'shot') due.push({t: d.wait ?? 0, at: d.path[0], kind: e.kind, k: d.by === 'foot' ? 0.3 : 0.6, wet: 0});
      } else if (f.kind === 'thing_shot') {
        const e = store().get(d.thing), at = e?.sys0 ?? e?.sys;
        if (!at || dist(at, R.game.eyeWorld()) > 60) return;
        R.sfx('daily_hit', {gain: 0.8, at});
        const n = norm(sub(at, R.game.eyeWorld()));
        R.dust?.emit({p: mad(at, up(), 0.08), v: scale(n, 1.6), n: d.spilled_ml > 0 ? 18 : 6, spread: 0.9, size: 0.06, life: 0.5, kind: 'foam', jitter: 0.03});
        if (d.spilled_ml > 0) R.sfx('daily_splash', {gain: 0.7, at});
      }
    },
  };
}
