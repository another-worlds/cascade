// Does it pay to push a line over its norm? Twelve worlds with the lines of a place held at 100 % and at 120 %.
// Writes push.json, work.mjs reads it. Run: node docs/world/push.mjs
import fs from 'node:fs';
import { fork } from 'node:child_process'; import { fileURLToPath } from 'node:url';
import { World, read, plain } from './model.mjs';
const T = 1000, base = Object.fromEntries(plain(read()).goods.map(g => [g.id, g.base])), CASES = [['gorn', ['gorn']], ['rudny+gorn', ['rudny', 'gorn']], ['sever', ['sever']], ['ice', ['ice']]];
const one = (at, k, seed) => { const w = new World(read(), { seed }).warm(30), L = at.flatMap(p => w.P[p].lines); if (k) for (const l of L) Object.defineProperty(l, 'run', { get: () => k, set() {} }); w.run(45);
  const flow = f => Object.entries(w.flow).filter(([q]) => f(...q.split(/[>:]/))).reduce((a, [q, v]) => a + v.kg / T * base[q.split(':')[1]], 0), out = at.reduce((a, p) => a + flow(x => x === p), 0), inn = at.reduce((a, p) => a + flow((x, y) => y === p), 0);
  return { add: (out - inn) / 45, broke: w.events.filter(e => e.t > 0 && e.kind === 'поломка' && at.includes(e.at)).length }; };
if (process.send) process.on('message', m => process.send(m.seeds.map(s => one(CASES[m.c][1], m.k, s)), () => process.disconnect()));
else { const job = m => new Promise((ok, no) => { const c = fork(fileURLToPath(import.meta.url)); c.on('message', ok); c.on('exit', e => e && no(new Error('exit ' + e))); c.send(m); });
  const res = {}; for (const ks of [[1, 1.2]]) { const r = await Promise.all(CASES.flatMap((_, c) => ks.flatMap(k => [[1, 2, 3], [4, 5, 6], [7, 8, 9], [10, 11, 12]].map(seeds => job({ c, k, seeds }).then(x => ({ c, k, x }))))));
    CASES.forEach(([name], c) => { const f = k => r.filter(q => q.c === c && q.k === k).flatMap(q => q.x), a = f(1), b = f(1.2), m = (x, q) => x.reduce((s, y) => s + y[q], 0) / x.length; console.log(name.padEnd(12), 'value/day', Math.round(m(a, 'add')), '→', Math.round(m(b, 'add')), ((m(b, 'add') / m(a, 'add') - 1) * 100).toFixed(1) + ' %', 'breaks', m(a, 'broke').toFixed(2), '→', m(b, 'broke').toFixed(2), 'better in', a.filter((y, i) => b[i].add > y.add).length, 'of', a.length); res[name] = { norm: Math.round(m(a, 'add')), pushed: Math.round(m(b, 'add')), broke: [m(a, 'broke'), m(b, 'broke')].map(x => +x.toFixed(1)), better: a.filter((y, i) => b[i].add > y.add).length, of: a.length }; }); }
  fs.writeFileSync(new URL('push.json', import.meta.url), JSON.stringify(res, null, 1) + '\n'); }
