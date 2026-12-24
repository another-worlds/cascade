// Is the air of the hangars' arrivals and departures free of the city?
//   node apps/mvp/tools/hangar-ways.mjs          every line: its length, the nearest mass, the ground
//   node apps/mvp/tools/hangar-ways.mjs --near 60 also every mass nearer than 60 m, with its box
// The lines are `lines` of crates/cascade-core/data/mvp-hangars.json (x, y, z, speed in city metres). Move a
// point there and run this again; the core's test `the_lines_keep_clear_of_the_city` asks for 25 m and fails below.
import {readFileSync} from 'node:fs';
const read = (f) => JSON.parse(readFileSync(new URL(`../../../crates/cascade-core/data/${f}`, import.meta.url), 'utf8'));
const city = read('mvp-places.json').city, plan = read('mvp-hangars.json');
const near = Number(process.argv[process.argv.indexOf('--near') + 1] || 0) * (process.argv.includes('--near') ? 1 : 0);
const V = [0, 1, 2], dist = (a, b) => Math.hypot(...V.map((k) => b[k] - a[k]));

/** The curve of the core (mvp/hangars/plan.rs, `Line::new`): Hermite pieces, tangents scaled to the segment. */
export function curve(P, gap = 6) {
  const out = [], last = P.length - 1;
  for (let i = 0; i < last; i++) {
    const L = dist(P[i], P[i + 1]) || 1e-9, n = Math.max(2, Math.ceil(L / gap));
    const slope = (j) => (j <= 0 || j >= last ? null : V.map((k) => ((P[j][k] - P[j - 1][k]) / (dist(P[j - 1], P[j]) || 1e-9) + (P[j + 1][k] - P[j][k]) / (dist(P[j], P[j + 1]) || 1e-9)) / 2));
    const chord = V.map((k) => (P[i + 1][k] - P[i][k]) / L), a = slope(i) ?? chord, b = slope(i + 1) ?? chord;
    for (let j = 0; j < n; j++) {
      const t = j / n, t2 = t * t, t3 = t2 * t;
      out.push(V.map((k) => (2 * t3 - 3 * t2 + 1) * P[i][k] + (t3 - 2 * t2 + t) * L * a[k] + (3 * t2 - 2 * t3) * P[i + 1][k] + (t3 - t2) * L * b[k]));
    }
  }
  out.push(P[last].slice(0, 3));
  return out;
}

const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
function off(points, x, z) {
  let best = Infinity;
  for (let i = 0; i + 1 < points.length; i++) {
    const [a, c] = [points[i], points[i + 1]], dx = c[0] - a[0], dz = c[1] - a[1];
    const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz)));
    best = Math.min(best, Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t));
  }
  return best;
}
/** The city's ground with its rifts, as gen-places.mjs has it. */
function ground(x, z) {
  let h = plan.deck;
  for (const r of city.river) { const half = r.width / 2, bank = r.bank ?? 24; h = Math.min(h, r.bed + (h - r.bed) * smooth(half, half + bank, off(r.points, x, z))); }
  return h;
}
const gate = plan.platform.l / 2 + 32; // its own mouth, up to z 128.5: there the frame of the gate is near on purpose
let bad = 0;
for (const [kind, lines] of Object.entries(plan.lines)) lines.forEach((points, i) => {
  const G = plan.gates[i], pts = curve(points);
  let len = 0, worst = [Infinity], low = [Infinity];
  const list = new Map();
  pts.forEach((p, j) => {
    if (j) len += dist(pts[j - 1], p);
    if (Math.abs(p[0] - G.x) < 16 && p[2] < G.z + gate) return;
    for (const s of city.solids) {
      if (s.kind === 'traffic' || s.id.startsWith(G.pad.replace(/_pad$/, ''))) continue; // its own gate
      const d = Math.hypot(...V.map((k) => Math.max(s.min[k] - p[k], p[k] - s.max[k], 0)));
      if (d < worst[0]) worst = [d, s.id, p.map(Math.round)];
      if (d < near && !(list.get(s.id)?.[0] <= d)) list.set(s.id, [d, p.map(Math.round), s.min.map(Math.round), s.max.map(Math.round)]);
    }
    const g = p[1] - ground(p[0], p[2]);
    if (g < low[0]) low = [g, p.map(Math.round)];
  });
  if (worst[0] < 25 || low[0] < 25) bad++;
  console.log(`${kind} ${G.name}: ${Math.round(len)} m, nearest ${worst[0].toFixed(0)} m ${worst[1]} at ${worst[2]}, ground ${low[0].toFixed(0)} m`);
  for (const [id, v] of [...list].sort((a, b) => a[1][0] - b[1][0])) console.log(`   ${v[0].toFixed(0)} m ${id} at ${v[1]}, box ${v[2]} … ${v[3]}`);
});
if (bad) { console.error(`${bad} lines come nearer than 25 m`); process.exitCode = 1; }
