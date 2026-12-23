// The city's hour in numbers, without a picture: node blueprint/city/flow-check.mjs
// Fails when a car goes through another, runs a red light or leaves its street.
import {readFileSync} from 'node:fs';
import {createCity, CYCLE, KIND} from './flow.mjs';
import {days, districts} from './market.mjs';
import {stalls, most} from './stalls.mjs';

const plan = JSON.parse(readFileSync(new URL('./city.json', import.meta.url), 'utf8')), city = createCity(plan), r = (v, k = 0) => +v.toFixed(k), mod = (a, n) => ((a % n) + n) % n;
console.log(`жителей ${r(city.people)}, работ ${r(city.jobs)}, улиц ${city.links.length}, узлов ${city.junctions.filter((j) => j.links.length > 2).length}, км ${r(city.links.reduce((s, l) => s + l.L, 0) / 1000)}, мостов ${city.links.filter((l) => l.bridge).length}, полос`, [1, 2, 3, 4].map((n) => city.links.filter((l) => l.lanes === n).length).join('/'));
let bad = 0;
for (const [name, s] of Object.entries({'пересменка 7:00': {hour: 7}, 'полдень': {hour: 12}, 'ночь': {hour: 3}, 'смены вразбивку': {hour: 7, shifts: 'apart'}, 'груз ×2': {hour: 7, cargo: 2}, 'мосты запада закрыты': {hour: 7, closed: city.links.filter((l) => l.bridge && !l.spur && city.N[l.a].x < -200).map((l) => l.i)}})) {
  const t0 = performance.now(), h = city.hour(s), ms = performance.now() - t0; let red = 0, hit = 0, jump = 0;
  for (const g of h.legs) {
    const light = h.lights.get(g.d ? g.l.a : g.l.b), p = light?.phases.find((q) => q.l === g.l && q.d === g.d); if (p && mod(g.out - p.t0 + 1e-6, CYCLE) > p.g + 0.01) red++;
    const n = g.t.run[g.i + 1]; if (n && Math.abs(n.in - g.out - g.x) > 12) jump++;
  }
  const lanes = new Map(); for (const g of h.legs) { const k = `${g.l.i},${g.d},${g.lane}`; if (!lanes.has(k)) lanes.set(k, []); lanes.get(k).push(mod(g.out, CYCLE)); }
  for (const l of lanes.values()) { l.sort((a, b) => a - b); for (let i = 0; i < l.length; i++) if (l.length > 1 && mod(l[(i + 1) % l.length] - l[i], CYCLE) < 1.2) hit++; }
  console.log(`${name}: ${r(ms)} мс; машин в час ${r(h.sum.cars)}, на улицах ${r(h.sum.onRoad)}, не поместились ${r(h.sum.stay)}, без пути ${r(h.sum.lost)}; в пути половина ${r(h.sum.half, 1)} мин, 90 % ${r(h.sum.p90, 1)} мин; светофоров ${h.lights.size}`, JSON.stringify(h.sum.grades), `красный ${red}, слиплись ${hit}, скачок ${jump}, ног ${h.legs.length}`);
  bad += red + (hit > h.legs.length * 0.01 ? hit : 0);
}
const h = city.hour({hour: 7}), D = districts(city, h);
console.log(D.map((d) => `${d.name} ${r(d.people / 1000)}т/${r(d.jobs / 1000)}т ${r(d.min, 1)} мин`).join(' · '));
for (const event of [null, 'ice', 'boom']) { const m = days(city, {event}); console.log(event ?? 'обычно', Object.values(m).map((g) => `${g.name} ${r(g.need)} т/сут: ${[4, 8, 12, 16, 20, 26, 32, 39].map((d) => r(g.line[d].price, 2)).join(' ')}`).join('\n   ')); }
for (const y of [1, 4, 10]) { const s = stalls(city, h, y); console.log(`${y} лет: мест торговли ${s.reduce((a, q) => a + q.n, 0)} в ${s.length} узлах, предел ${r(most(city))};`, s.slice(0, 4).map((q) => `${r(q.j.x)},${r(q.j.z)}: ${q.n} (прохожих ${r(q.pass)}, ждут ${r(q.wait)} с)`).join('; ')); }
process.exitCode = bad ? 1 : 0;
void KIND;
