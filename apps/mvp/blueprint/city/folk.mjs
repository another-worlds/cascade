// People at the junctions the page shows from the ground. A picture of the
// place, not a count: the count is in flow.mjs and stalls.mjs. Where they stand
// comes from the plan all the same: at the counters, at the crossing, on the
// free side of the walkway.
import {makePeople} from '../../src/people.mjs';

const hash = (n) => { const s = Math.sin(n * 91.7 + 47.1) * 43758.5453; return s - Math.floor(s); };
const POSE = ['stand', 'talk', 'folded', 'tablet', 'stand', 'lean'];

/** `at`: [[x, z]…] of the junctions; `list`: the stalls of the hour. → {update(t, eye), trade(on)} */
export function buildFolk(city, root, at, list) {
  const calm = {stand: [], walk: []}, trade = {stand: [], walk: []}, up = 0.16;
  for (const [x, z] of at) {
    const j = city.junctions.reduce((a, b) => (Math.hypot(b.x - x, b.z - z) < Math.hypot(a.x - x, a.z - z) ? b : a)), s = list.find((q) => q.j === j);
    for (const l of j.links) if (!(l.spur && l.ramp)) for (const side of [-1, 1]) {
      const dir = l.a === j.k ? 0 : 1, on = (s_, off) => city.pointOf(l, dir, s_, side * (l.half + off));
      // Waiting at the crossing.
      for (let i = 0; i < 3; i++) if (hash(i + l.i * 2.3 + side) > 0.35) { const q = on(1.2 + i * 0.9, 1.0 + hash(i * 3 + l.i) * 2.4), w = Math.atan2(q.way[1], q.way[0]); calm.stand.push([q.p[0], q.p[2], -w + Math.PI / 2 + (hash(i * 7 + l.i) - 0.5), POSE[Math.floor(hash(i + l.i * 5) * 4)], undefined, q.p[1] + up]); }
      // Walking on the free side, on the flat parts.
      for (let k = 0; k < 4; k++) { const a = on(12 + k * 26, 1.2), b = on(34 + k * 26, 1.3); if (34 + k * 26 > l.L - 15) break; if (Math.abs(a.p[1] - b.p[1]) < 0.14) calm.walk.push({a: [a.p[0], a.p[2]], b: [b.p[0], b.p[2]], n: 1 + Math.round(hash(k + l.i)), v: 1.1 + hash(k * 3 + l.i) * 0.4, up: (a.p[1] + b.p[1]) / 2 + up}); }
    }
    for (const q of s?.slots ?? []) if (q.i < 16 && hash(q.i * 2.9 + q.l.i + q.side) > 0.45) {
      const out = [-q.way[1] * q.side, q.way[0] * q.side], put = (d, along, yaw, pose, figure) => trade.stand.push([q.p[0] + out[0] * d + q.way[0] * along, q.p[2] + out[1] * d + q.way[1] * along, yaw, pose, figure, q.p[1] + up]), away = Math.atan2(-out[0], -out[1]);
      if (q.step >= 2) put(0.38, 0.1, away + Math.PI, 'stand', undefined);                                                     // the trader, behind the counter
      put(-0.95, hash(q.i) * 0.8 - 0.4, away + (hash(q.i * 4) - 0.5) * 0.8, POSE[Math.floor(hash(q.i * 6.1) * 5)], undefined); if (hash(q.i * 8.3) > 0.6) put(-1.3, 0.75, away + 0.9, 'talk', undefined);
    }
  }
  const light = () => ({c: [0.36, 0.29, 0.22], d: [0, 0.12, 0], sun: 1}), a = makePeople(calm, root, {light}), b = makePeople(trade, root, {light});
  return {count: calm.stand.length + calm.walk.reduce((s, w) => s + w.n, 0) + trade.stand.length, trade(on) { if (b) b.on = on; }, update(t, eye) { a?.update(t, eye); b?.update(t, b.on === false ? [1e6, 0, 0] : eye); }};
}
