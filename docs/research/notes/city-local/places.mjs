// The places the rings do not reach, and who goes there: the drawing's own gravity, place by place.
//   node places.mjs <folder with city.json, flow.mjs, rules.mjs of d292a29b>   writes places.json
// The same formula as ../city-people/people.mjs, which keeps only the sum of them per home.
import {readFileSync, writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const dir = resolve(process.argv[2] ?? '.'), load = (f) => import(pathToFileURL(resolve(dir, f)).href), json = (f) => JSON.parse(readFileSync(f, 'utf8'));
const {createCity} = await load('flow.mjs'), {ways} = await load('rules.mjs');
const city = createCity(json(resolve(dir, 'city.json'))), stops = json(new URL('../city-people/rings.json', import.meta.url)).rings.flatMap((r) => r.stops), known = json(new URL('../city-people/people.json', import.meta.url)).homes;
const free = (l) => l.L / l.v + 14, near = (w, p) => p.gates.reduce((b, k) => (w.to(k) < w.to(b) ? k : b), p.gates[0]), boxOf = new Map(city.plan.parcels.map((p) => [p.id, p.box]));
const box = (p) => boxOf.get(p.id) ?? [p.x - 60, p.z - 60, p.x + 60, p.z + 60], far = (p, s) => { const b = box(p); return Math.hypot(Math.max(b[0] - s.at[0], 0, s.at[0] - b[2]), Math.max(b[1] - s.at[1], 0, s.at[1] - b[3])); };
const flow = city.homes.map((h) => { const w = ways(city.adj, h.gates.map((k) => [k, 0]), free), row = city.work.map((q) => (q === h ? 0 : q.jobs / (2 + w.to(near(w, q)) / 60) ** 1.6)), s = row.reduce((a, b) => a + b, 0); return row.map((v) => h.people * v / s); });
const col = city.work.map((_, j) => flow.reduce((s, r) => s + r[j], 0));
// A place of work is far when no stop of the rings is within 800 m of its wall. `from`: how many of its workers live in each home, in the order of people.json.
const places = city.work.flatMap((q, j) => { const d = Math.min(...stops.map((s) => far(q, s))); if (d <= 800) return []; return [{id: q.id, use: q.use, box: box(q).map(Math.round), jobs: +q.jobs.toFixed(1), d: Math.round(d), from: known.map((h) => { const i = city.homes.findIndex((c) => c.id === h.id); return +(q.jobs * flow[i][j] / col[j]).toFixed(1); })}]; });
const homes = known.filter((h) => h.metres > 800).map((h) => ({id: h.id, people: h.people, box: box(city.homes.find((c) => c.id === h.id)).map(Math.round), d: h.metres}));
// What stands around, for the maps: every body with its use.
const bodies = city.places.filter((p) => boxOf.has(p.id)).map((p) => [p.use, ...boxOf.get(p.id).map(Math.round)]);
writeFileSync(new URL('./places.json', import.meta.url), JSON.stringify({about: 'Made by places.mjs from the drawing of the city at d292a29b. places: work farther than 800 m from any stop of the rings; box: x0 z0 x1 z1, metres; from: its workers by home, in the order of ../city-people/people.json. homes: those farther than 800 m. bodies: use and box, for the maps.', homes, places, bodies}).replace(/\{"id"/g, '\n{"id"').replace(/"bodies":/, '\n"bodies":') + '\n');
const sum = (a) => a.reduce((s, v) => s + v, 0); console.log(`${places.length} places, ${Math.round(sum(places.map((p) => p.jobs)))} jobs; by the homes ${Math.round(sum(places.flatMap((p) => p.from)))}, the plan of the rings has ${sum(known.map((h) => h.jobsFar))}; homes ${homes.map((h) => h.id)}`);
