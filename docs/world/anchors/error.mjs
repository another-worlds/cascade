// How far the flows of the world may be from the truth, and what something new does to them. Three runs of about half a minute:
//   node docs/world/anchors/error.mjs flows    72 worlds: chance alone, then every guess shaken
//   node docs/world/anchors/error.mjs new      new places against the same worlds
//   node docs/world/anchors/error.mjs planet   three ways to settle «Остальная планета»
import fs from 'node:fs';
import { many, here } from './lab.mjs';
const N = 24, S = Array.from({ length: N }, (_, i) => i + 1), what = process.argv[2], save = (f, o) => fs.writeFileSync(here(f), JSON.stringify(o, null, 1) + '\n');
const q = (x, p) => { const s = [...x].sort((a, b) => a - b), i = p * (s.length - 1), k = Math.floor(i); return s[k] + ((s[k + 1] ?? s[k]) - s[k]) * (i - k); }, col = (r, k) => r.map(x => x[k]);
const sum = r => Object.fromEntries(Object.keys(r[0]).map(k => [k, [.1, .5, .9].map(p => +q(col(r, k), p).toPrecision(5))]));
if (what === 'flows') { const all = await many([...S.map(seed => ({ seed })), ...Array.from({ length: 48 }, (_, i) => ({ seed: i + 1, shook: true }))], 26); save('flows.json', { chance: sum(all.slice(0, N)), guesses: sum(all.slice(N)) }); }
const g = x => [x, 'догадка', ''], line = (id, name, inn, out, t, mw) => ({ id, name, in: Object.fromEntries(Object.entries(inn).map(([k, v]) => [k, g(v)])), out: { [out]: g(1) }, t_day: g(t), mw: g(mw) });
const run = async (list, file) => { const all = await many(list.flatMap(([, add]) => S.slice(0, 12).map(seed => ({ seed, add }))), 26); save(file, Object.fromEntries(list.map(([name], i) => [name, sum(all.slice(i * 12, i * 12 + 12))]))); };
if (what === 'new') await run([
  ['base', null],
  ['town', { kind: 'folk', at: 'land', n: 20000 }],
  ['strip', { kind: 'folk', at: 'land', n: 900 }],
  ['town_big', { kind: 'folk', at: 'land', n: 600000 }],
  ['plant', { kind: 'line', at: 'gate', line: line('drives', 'Вторая верфь', { alloy: 0.5, metal: 0.6 }, 'hull', 60, 20) }],
  ['plant_big', { kind: 'line', at: 'gate', line: line('drives', 'Вторая верфь', { alloy: 0.5, metal: 0.6 }, 'hull', 160, 50) }],
  ['moon_big', { kind: 'folk', at: 'kupol', n: 30000 }],
], 'new.json');
if (what === 'planet') await run([
  ['third', null],
  ['gates', { kind: 'planet', k: 0.1, fields: 0.2, wares: 0.57, food: 0.0024 }],
  ['farms', [{ kind: 'planet', k: 0.1, fields: 0.2, wares: 0.57 }, { kind: 'farms', t: 5200 }]],
], 'planet.json');
console.log(what, 'done');
