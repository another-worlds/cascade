// How close the walls are (ADR 0072). The core measures the free way on the
// six sides of the hull and brakes before a solid by itself (mvp/near.rs);
// here is what the pilot sees and hears of it: marks on the glass where the
// walls are, the plan on the landing page (pages.mjs), short tones that
// quicken as a wall comes nearer. Silent at rest, on the ground, and when the
// way only grows: a ship that stands beside a wall does not nag.
import {MODE} from '../game/frames.mjs';
import {qunrot, clamp} from '../game/math.mjs';
import {INK} from './ink.mjs';

/** The sides in the core's order (near.rs, SIDES): the words, the keys that go there. */
export const SIDES = [
  {d: [1, 0, 0], at: 'СПРАВА', go: 'ВПРАВО D'}, {d: [-1, 0, 0], at: 'СЛЕВА', go: 'ВЛЕВО A'},
  {d: [0, 1, 0], at: 'СВЕРХУ', go: 'ВВЕРХ ПРОБЕЛ'}, {d: [0, -1, 0], at: 'СНИЗУ', go: 'ВНИЗ V'},
  {d: [0, 0, 1], at: 'СЗАДИ', go: 'НАЗАД S'}, {d: [0, 0, -1], at: 'ВПЕРЕДИ', go: 'ВПЕРЁД W'},
];
const DOWN = 3;
/** A side is shown from here, metres; is near; is close. */
export const SHOW = 15, NEAR = 4, CLOSE = 1.5;
const SOUND = 10;
const ru = (v) => (v < 9.95 ? v.toFixed(1) : String(Math.round(v))).replace('.', ',');

export function createNear({game, C, sound}) {
  const g = game.g;
  /** `free`: metres by side; `v`: how fast each closes; `holds`: the help brakes now. */
  const N = {free: [999, 999, 999, 999, 999, 999], v: [0, 0, 0, 0, 0, 0], tight: false, holds: false, beeps: 0, ru};
  let held = -9, next = 0;

  N.step = () => {
    const S = game.ship, fly = S.mode === MODE.flight, v = qunrot(S.q, S.vel);
    for (let i = 0; i < 6; i++) { const d = SIDES[i].d; N.free[i] = S.free[i]; N.v[i] = v[0] * d[0] + v[1] * d[1] + v[2] * d[2]; }
    N.tight = fly && S.gap < 25 && S.speed < 45;
    if (S.holds && fly) held = g.t;
    if (held > g.t) held = -9; // the time went back (a debugger's jump)
    N.holds = fly && g.t - held < 0.5;
    // The tone: the nearest of the sides that close. The pad has the height for it.
    let near = SOUND;
    if (fly && g.seated && C.live > 0) for (let i = 0; i < 6; i++) if (N.v[i] > 0.2 && N.free[i] < near && !(i === DOWN && S.over >= 0)) near = N.free[i];
    if (near < SOUND && (g.t >= next || next - g.t > 2)) {
      sound('near', 0.34 + 0.2 * (1 - near / SOUND), {k: 1 - near / SOUND});
      next = g.t + 0.13 + 0.085 * near;
      N.beeps++;
    }
  };
  /** What a side looks like now: null, or its colour, strength and share of nearness. */
  const look = (i) => {
    const d = N.free[i];
    if (d > SHOW && !(N.v[i] > 2 && d < N.v[i] * 4)) return null;
    const k = clamp(1 - d / SHOW, 0, 1);
    return {k, a: 0.45 + 0.5 * k, c: d < CLOSE ? INK.a : d < NEAR ? INK.w : INK.c, s: ru(d)};
  };

  /** Marks on the glass: a bar at the edge that looks at the wall, longer and
   *  thicker as it comes; ahead, corners that close in on the nose. */
  N.glass = (V) => {
    if (game.ship.mode !== MODE.flight || (!N.tight && !N.v.some((v, i) => v > 2 && N.free[i] < v * 4))) return;
    for (const [i, x] of [[0, 222], [1, -222]]) {
      const q = look(i);
      if (!q) continue;
      const h = 14 + 44 * q.k, s = Math.sign(x);
      V.line(x, 40 - h, x, 40 + h, 2.4 + 4 * q.k, q.c, q.a);
      V.text(q.s, x - 12 * s, 31, 27, q.c, s, q.a);
    }
    const up = look(2), back = look(4), nose = look(5);
    if (up) { const h = 14 + 44 * up.k; V.line(-h, 126, h, 126, 2.4 + 4 * up.k, up.c, up.a); V.text(up.s, 0, 100, 27, up.c, 0, up.a); }
    if (back) { const h = 14 + 44 * back.k; V.line(-h, -99, h, -99, 2.4 + 4 * back.k, back.c, back.a); V.text(`сзади ${back.s}`, h + 10, -107, 24, back.c, -1, back.a); }
    if (nose) {
      const r = 66 - 42 * nose.k, e = 9 + 6 * nose.k, w = 2.2 + 1.6 * nose.k;
      for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { V.line(a * r, b * r, a * (r - e), b * r, w, nose.c, nose.a); V.line(a * r, b * r, a * r, b * (r - e), w, nose.c, nose.a); }
      V.text(nose.s, r + 8, -r - 2, 27, nose.c, -1, nose.a);
    }
  };

  /** The way out in the words of the keys: the side with the most room. */
  N.way = () => {
    let best = -1;
    for (const i of [4, 5, 1, 0, 2, 3]) if (!(game.ship.touch >> i & 1) && N.free[i] > 1.2 && (best < 0 || N.free[i] > N.free[best] + 0.5)) best = i;
    return best < 0 ? '' : SIDES[best].go;
  };
  return N;
}
