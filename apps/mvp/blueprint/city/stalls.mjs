// What people build themselves. Nobody draws it in the plan; the plan only
// says where it will come: where many pass and have to stand and wait, and
// where nobody forbids it. A place grows by steps while people pay for it and
// slides back when they are gone.
import {NORM} from './rules.mjs';
import {CYCLE} from './flow.mjs';

export const STEPS = ['краска на полу', 'ящик', 'навес', 'киоск', 'общая крыша'];
const YEAR = 1.25;                                                  // years for a step (Durban: six in seven)
const hash = (n) => { const s = Math.sin(n * 91.7 + 47.1) * 43758.5453; return s - Math.floor(s); };

/**
 * Where trade grows by itself: corners of the junctions with a light.
 * → [{j, wait, pass, want, room, n, step, slots: [{p, yaw, step, i}]}]
 */
export function stalls(city, hour, years = 6) {
  const all = [];
  for (const s of hour.lights.values()) {
    const j = s.j;
    // Passers a day: the buses that stop at this junction (every bus once, a third of its people change here) and the people of the doors round it.
    let bus = 0, near = 0;
    for (const p of s.phases) bus += hour.legs.reduce((a, g) => a + (g.l === p.l && g.d === p.d && g.t.kind === 'bus' ? 1 : 0), 0) * 3600 / CYCLE;
    for (const l of j.links) { const o = city.N[l.a === j.k ? l.b : l.a].door; if (o) near += o.people * 0.25 + o.jobs * 0.5; }
    const pass = bus * 40 * 0.33 * 9 + near, wait = s.wait, want = pass / NORM.stall.v * (wait > 30 ? 2 : 1);
    // Room: along the walkways, 3 m clear of the crossing, one place each 2.6 m on both sides, as far as people see it from the corner; every fifth place stays open.
    const slots = [];
    for (const l of j.links) if (!(l.spur && l.ramp)) for (const side of [-1, 1]) for (let i = 0; i < 26; i++) { const dir = l.a === j.k ? 0 : 1, s_ = 9 + i * 2.6; if (s_ > l.L - 20) break; if (hash(i * 7.7 + l.i * 3.1 + side) < 0.2) continue; const q = city.pointOf(l, dir, s_, side * (l.half + 3.25)); slots.push({...q, side, i, l}); }
    if (slots.length > 3) all.push({j, wait, pass, want, room: slots.length, all: slots});
  }
  // The city lets a share of its people trade in the street; busy corners take the places first.
  let lo = 0, hi = 1; for (let i = 0; i < 24; i++) { const k = (lo + hi) / 2; if (all.reduce((a, q) => a + Math.min(q.room, q.want * k), 0) > most(city) * 0.8) hi = k; else lo = k; }
  const age = years / YEAR;
  for (const q of all) {
    const cap = Math.min(q.room, Math.round(q.want * lo)), keen = Math.min(1.4, cap / q.room); q.all.sort((a, b) => a.i - b.i || a.side - b.side);
    const use = q.all.slice(0, cap).map((s, i) => ({...s, step: Math.floor(Math.max(0, Math.min(3, age * (0.55 + 0.5 * keen) * (1 - 0.55 * i / cap) + hash(i + q.j.k) * 1.4 - 0.9)))}));
    q.slots = use.filter((s, i) => age > i / cap * 1.6); q.n = q.slots.length; q.roof = age > 4 && keen > 0.5; delete q.all;
  }
  return all.filter((q) => q.n).sort((a, b) => b.n - a.n);
}
/** The most the city lets: 2.5 % of its people. */
export const most = (city) => city.people * NORM.stallMax.v;
