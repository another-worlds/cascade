// How far the flows of the world may be from the truth, and what something new does to them. Three runs, each under a minute:
//   node docs/world/anchors/error.mjs flows    72 worlds: chance alone, then every guess shaken
//   node docs/world/anchors/error.mjs free     96 worlds where power and fields do not follow the need: how many die
//   node docs/world/anchors/error.mjs new      new places against the same worlds
import fs from 'node:fs';
import { many, here } from './lab.mjs';
const N = 24, S = Array.from({ length: N }, (_, i) => i + 1), what = process.argv[2], save = (f, o) => fs.writeFileSync(here(f), JSON.stringify(o, null, 1) + '\n');
const q = (x, p) => { const s = [...x].sort((a, b) => a - b), i = p * (s.length - 1), k = Math.floor(i); return s[k] + ((s[k + 1] ?? s[k]) - s[k]) * (i - k); }, col = (r, k) => r.map(x => x[k]);
const sum = r => ({ ...Object.fromEntries(Object.keys(r[0]).map(k => [k, [.1, .5, .9].map(p => +q(col(r, k), p).toPrecision(5))])), worlds: r.length, dead: r.filter(x => x.stuck).length }); // dead: the station works at less than two thirds for want of food or water the whole last week
if (what === 'flows') { const all = await many([...S.map(seed => ({ seed })), ...Array.from({ length: 48 }, (_, i) => ({ seed: i + 1, shook: true }))], 26); save('flows.json', { chance: sum(all.slice(0, N)), guesses: sum(all.slice(N)) }); }
if (what === 'free') { const r = await many(Array.from({ length: 96 }, (_, i) => ({ seed: i + 1, shook: 'free' })), 28); save('free.json', { worlds: r.length, dead: r.filter(x => x.stuck).length, hungry: r.filter(x => x.hungry_h > 200).length }); }
const g = x => [x, 'догадка', ''], line = (id, name, inn, out, t, mw) => ({ id, name, in: Object.fromEntries(Object.entries(inn).map(([k, v]) => [k, g(v)])), out: { [out]: g(1) }, t_day: g(t), mw: g(mw) });
const run = async (list, file, n = 12) => { const all = await many(list.flatMap(([, add]) => S.slice(0, n).map(seed => ({ seed, add }))), 28); save(file, Object.fromEntries(list.map(([name], i) => [name, sum(all.slice(i * n, i * n + n))]))); };
if (what === 'new') await run([
  ['base', null],
  ['town', { kind: 'folk', at: 'land', n: 20000 }],
  ['strip', { kind: 'folk', at: 'land', n: 900 }],
  ['town_big', { kind: 'folk', at: 'land', n: 600000 }],
  ['plant_small', { kind: 'line', at: 'gate', line: line('drives', 'Вторая верфь', { alloy: 0.5, metal: 0.6 }, 'hull', 20, 7) }],
  ['plant', { kind: 'line', at: 'gate', line: line('drives', 'Вторая верфь', { alloy: 0.5, metal: 0.6 }, 'hull', 60, 20) }],
  ['plant_big', { kind: 'line', at: 'gate', line: line('drives', 'Вторая верфь', { alloy: 0.5, metal: 0.6 }, 'hull', 160, 50) }],
  ['moon_big', { kind: 'folk', at: 'kupol', n: 30000 }],
], 'new.json');
console.log(what, 'done');
