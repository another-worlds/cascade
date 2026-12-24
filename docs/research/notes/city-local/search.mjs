// Looks for local lines from one stop of the rings to another through the far places.
//   node search.mjs [least trips an hour per kilometre, 500]   prints lines for local.json; a hand then smooths and names them
// Greedy: the line that takes most trips over the price of its kilometres is laid first, the next one sees only what is left.
import {readFileSync} from 'node:fs';
const json = (f) => JSON.parse(readFileSync(new URL(f, import.meta.url), 'utf8')), {places, homes, bodies} = json('./places.json'), rings = json('../city-people/rings.json').rings;
const PRICE = +(process.argv[2] ?? 500), WALK = 400, STEP = [450, 1750], LONG = [1500, 13000], TURN = Math.cos(75 * Math.PI / 180), BEAM = 260, PER_JOB = 0.4842, HOME = 0.36;
const flat = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]), toBox = (p, b) => Math.hypot(Math.max(b[0] - p[0], 0, p[0] - b[2]), Math.max(b[1] - p[1], 0, p[1] - b[3]));
const wants = [...places.map((p) => ({id: p.id, box: p.box, v: p.jobs * PER_JOB})), ...homes.map((h) => ({id: h.id, box: h.box, v: h.people * HOME}))];
const ends = rings.flatMap((r) => r.stops.map((s) => ({id: s.id, at: s.at, end: true}))), solid = bodies.map((b) => b.slice(1));
const small = wants.filter((w) => w.box[2] - w.box[0] <= 120), mid = (w) => [(w.box[0] + w.box[2]) / 2, (w.box[1] + w.box[3]) / 2];
// Between two neighbours: one stop takes both, each a walk of 400 m at most.
const pairs = small.flatMap((a, i) => small.slice(i + 1).flatMap((b) => { const p = mid(a), q = mid(b), L = flat(p, q); return L > 250 && L <= 800 ? [{id: `${a.id}+${b.id}`, at: [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]}] : []; }));
const spots = [...ends, ...pairs, ...wants.flatMap((w) => { const b = w.box, x = (b[0] + b[2]) / 2, z = (b[1] + b[3]) / 2; return b[2] - b[0] <= 120 ? [{id: w.id, at: [x, z]}] : [[x, b[1] - 40], [x, b[3] + 40], [b[0] - 40, z], [b[2] + 40, z]].map((at, i) => ({id: `${w.id}${'nswe'[i]}`, at})); })].filter((s) => s.end || !solid.some((b) => toBox(s.at, b) < 20));
// A line goes between the bodies, over the roofs of the works.
const cuts = (a, b, q) => { let lo = 0, hi = 1; for (const [p, d, x0, x1] of [[a[0], b[0] - a[0], q[0] + 6, q[2] - 6], [a[1], b[1] - a[1], q[1] + 6, q[3] - 6]]) { if (Math.abs(d) < 1e-9) { if (p < x0 || p > x1) return false; continue; } let u = (x0 - p) / d, v = (x1 - p) / d; if (u > v) [u, v] = [v, u]; lo = Math.max(lo, u); hi = Math.min(hi, v); if (lo > hi) return false; } return true; };
const next = spots.map((s, i) => spots.flatMap((q, j) => { const L = flat(s.at, q.at); return i === j || L < STEP[0] || L > STEP[1] || (/[nswe]$/.test(s.id) && s.id.slice(0, -1) === q.id.slice(0, -1)) || solid.some((b) => cuts(s.at, q.at, b) && !(s.end && toBox(s.at, b) < 60) && !(q.end && toBox(q.at, b) < 60)) ? [] : [[j, L]]; }));
const takes = spots.map((s) => wants.flatMap((w, k) => (toBox(s.at, w.box) <= WALK + 1 ? [k] : []))), left = new Set(wants.keys()), lines = [];
const straight = (a, b, c) => { const u = [b[0] - a[0], b[1] - a[1]], v = [c[0] - b[0], c[1] - b[1]]; return (u[0] * v[0] + u[1] * v[1]) / Math.hypot(...u) / Math.hypot(...v); };
for (let round = 0; round < 40; round++) {
  let best = {net: 0};
  for (let s = 0; s < ends.length; s++) {
    let front = [{way: [s], got: new Set(), v: 0, L: 0}];
    for (let depth = 0; depth < 15 && front.length; depth++) {
      const grown = new Map();
      for (const f of front) { const i = f.way.at(-1); for (const [j, L] of next[i]) {
        if (f.way.includes(j) || f.L + L > LONG[1]) continue; const prev = f.way.at(-2); if (prev !== undefined && straight(spots[prev].at, spots[i].at, spots[j].at) < TURN) continue;
        const got = new Set(f.got); let v = f.v; for (const k of takes[j]) if (left.has(k) && !got.has(k)) { got.add(k); v += wants[k].v; }
        const g = {way: [...f.way, j], got, v, L: f.L + L}, net = v - PRICE * g.L / 1000;
        if (spots[j].end) { if (g.L > LONG[0] && net > best.net && flat(spots[s].at, spots[j].at) > 900) best = {...g, net}; continue; }
        const key = `${j}:${prev}:${Math.round(v / 60)}`; if (!grown.has(key) || grown.get(key).net < net) grown.set(key, {...g, net});
      } }
      front = [...grown.values()].sort((a, b) => b.net - a.net).slice(0, BEAM);
    }
  }
  if (!best.net) break;
  for (const k of best.got) left.delete(k); lines.push(best);
  console.error(`${String(lines.length).padStart(2)} ${best.way.map((i) => spots[i].id).join(' ')}  ${(best.L / 1000).toFixed(1)} km  ${Math.round(best.v)} trips  ${Math.round(best.v / best.L * 1000)} per km`);
}
const all = wants.reduce((s, w) => s + w.v, 0), rest = [...left].reduce((s, k) => s + wants[k].v, 0);
console.error(`lines ${lines.length}, ${(lines.reduce((s, l) => s + l.L, 0) / 1000).toFixed(1)} km, take ${Math.round(all - rest)} of ${Math.round(all)}`);
console.log(JSON.stringify(lines.map((l) => l.way.map((i) => ({id: spots[i].id, at: spots[i].at.map(Math.round)})))));
