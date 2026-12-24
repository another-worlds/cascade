// Who goes where: the drawing's own gravity, folded onto the stops of the rings.
//   node people.mjs <folder with city.json, flow.mjs, rules.mjs of d292a29b>   writes people.json
// flow.mjs keeps its table to itself, so the same formula stands here on what it exports.
import {readFileSync, writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const dir = resolve(process.argv[2] ?? '.'), load = (f) => import(pathToFileURL(resolve(dir, f)).href);
const {createCity} = await load('flow.mjs'), {ways} = await load('rules.mjs');
const city = createCity(JSON.parse(readFileSync(resolve(dir, 'city.json'), 'utf8')));
const R = JSON.parse(readFileSync(new URL('./rings.json', import.meta.url), 'utf8')), SIX = Object.keys(R.bodies);
const stops = R.rings.flatMap((r) => r.stops), free = (l) => l.L / l.v + 14, near = (w, p) => p.gates.reduce((b, k) => (w.to(k) < w.to(b) ? k : b), p.gates[0]);
// From a wall of the place to the stop, metres: a kilometre-long body is reached at its near wall.
const boxOf = new Map(city.plan.parcels.map((p) => [p.id, p.box]));
const far = (p, s) => { const b = boxOf.get(p.id) ?? [p.x - 60, p.z - 60, p.x + 60, p.z + 60]; return Math.hypot(Math.max(b[0] - s.at[0], 0, s.at[0] - b[2]), Math.max(b[1] - s.at[1], 0, s.at[1] - b[3])); };
const best = (p) => { let b = stops[0]; for (const s of stops) if (far(p, s) < far(p, b)) b = s; return [b.id, Math.round(far(p, b))]; };
const flow = city.homes.map((h) => { const w = ways(city.adj, h.gates.map((k) => [k, 0]), free), row = city.work.map((q) => (q === h ? 0 : q.jobs / (2 + w.to(near(w, q)) / 60) ** 1.6)), s = row.reduce((a, b) => a + b, 0); return row.map((v) => h.people * v / s); });
const col = city.work.map((_, j) => flow.reduce((s, r) => s + r[j], 0));
const homes = city.homes.map((h, i) => {
  const [stop, metres] = best(h), six = {}, trade = {}, other = {}; let jobsFar = 0;
  // Workers of a place come as its jobs ask, shared between the homes as gravity says.
  city.work.forEach((q, j) => { const v = q.jobs * flow[i][j] / col[j]; if (SIX.includes(q.id)) { six[q.id] = +v.toFixed(1); return; } const [s, m] = best(q); if (m > 800) { jobsFar += v; return; } other[s] = +((other[s] ?? 0) + v).toFixed(1); if (q.use === 'trade') trade[s] = +((trade[s] ?? 0) + v).toFixed(1); });
  return {id: h.id, people: h.people, at: [Math.round(h.x), Math.round(h.z)], stop, metres, six, other, trade, jobsFar: Math.round(jobsFar)};
});
writeFileSync(new URL('./people.json', import.meta.url), JSON.stringify({about: 'Made by people.mjs from the drawing of the city at d292a29b. Per home: its stop, the metres to it, the jobs it fills in the six bodies, at other places within 800 m of a stop, and farther.', homes}, null, 1).replace(/\n {3,}/g, ' ') + '\n');
for (const h of homes) console.log(h.id.padEnd(9), String(h.people).padStart(6), h.stop.padEnd(7), String(h.metres).padStart(5), 'm  six', Math.round(Object.values(h.six).reduce((a, b) => a + b, 0)), 'other', Math.round(Object.values(h.other).reduce((a, b) => a + b, 0)), 'far', h.jobsFar);
