// Is there enough power on the Moon? The same worlds with other numbers of the lines and reactors. Run: node docs/world/moon/power.mjs
// Limits written before the first run (26 December, 02:10): a calm world never cuts; 24 usual worlds cut 5 % of the hours or less and lose 5 % or less of
// metal, alloy, cells and water against a world with power to spare; one reactor out for 1.5 days puts nobody on the Moon on a ration.
import fs from 'node:fs';
import { fork } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { World, read } from '../model.mjs';
const T = 1000, WARM = 25, DAYS = 40, L = [['gorn', 'fe', 'металл'], ['gorn', 'ti', 'сплав'], ['sever', 'cells', 'батареи'], ['sever', 'press', 'детали'], ['ice', 'pump', 'вода'], ['farm', 'grow', 'еда']];
/** set: {"sever.cells": 64, "gens": [210, 210]} in MW; no key means world.json as it is. */
function live({ set = {}, seed = 1, hazards = true, out = 0 }) {
  const raw = read(); for (const [k, v] of Object.entries(set)) { if (k === 'gens') { const p = raw.places.find(x => x.id === 'kupol').power, g = p.gens[0]; p.gens = v.map((mw, i) => ({ ...structuredClone(g), id: 'n' + (i + 1), name: 'Реактор округа ' + (i + 1), mw: [mw, 'догадка', ''] })); continue; } if (k === 'shed') { for (const [q, r] of Object.entries(v)) { const [p, l] = q.split('.'); raw.places.find(x => x.id === p).lines.find(x => x.id === l).shed = [r, 'догадка', '']; } continue; } const [p, l] = k.split('.'); raw.places.find(x => x.id === p).lines.find(x => x.id === l).mw[0] = v; }
  const w = new World(raw, { seed, hazards, shocks: out ? [{ day: 5, kind: 'break', at: 'kupol', line: 'n1', days: out, name: 'проба' }] : [] }).warm(WARM), k = w.P.kupol, moon = new Set(w.d.places.filter(p => p.body === 'moon').map(p => p.id));
  let cut = 0, low = 1, ask = 0, peak = 0; const hours = DAYS * 24, share = [];
  for (let i = 0; i < DAYS * 96; i++) { w.step(); const f = Math.min(1, k.mw / Math.max(1, k.asked)); if (f < 0.999) cut++; low = Math.min(low, f); ask += k.asked; peak = Math.max(peak, k.asked); share.push(f); }
  const G = w.ledger(); if (Object.values(G.gap).some(Boolean) || G.money) throw new Error('the books do not close');
  return { cut: cut / DAYS / 96, low, ask: ask / DAYS / 96, peak, made: Object.fromEntries(L.map(([p, l, n]) => [n, w.P[p].lines.find(x => x.id === l).sum / T / DAYS])),
    ration: w.events.filter(e => e.t > 0 && e.kind === 'норма' && moon.has(e.at)).length, after: w.events.filter(e => e.t >= 119.9 && moon.has(e.at)).slice(0, 14).map(e => [+(e.t - 120).toFixed(1), e.kind, e.text]), gens: w.events.filter(e => e.t > 0 && e.kind === 'поломка' && /Реактор/.test(e.text)).length };
}
if (process.send) process.on('message', j => process.send(j.map(live), () => process.disconnect()));
else {
  const many = async jobs => { const n = Math.min(16, jobs.length), parts = Array.from({ length: n }, () => []), out = []; jobs.forEach((j, i) => parts[i % n].push([i, j])); await Promise.all(parts.map(p => new Promise((ok, no) => { const c = fork(fileURLToPath(import.meta.url)); c.on('message', x => { x.forEach((y, i) => out[p[i][0]] = y); ok(); }); c.on('exit', e => e && no(new Error('exit ' + e))); c.send(p.map(x => x[1])); }))); return out; };
  const OLD = { 'sever.cells': 4, 'sever.press': 6, 'sever.assembly': 2, 'gorn.ti': 60, 'farm.grow': 90 }, CASES = { 'прежние числа, два реактора': { ...OLD, gens: [210, 210] }, 'верные числа, два реактора': { gens: [210, 210] }, 'верные числа, три реактора: так в модели': {}, 'тока вдоволь, для сравнения': { gens: [900, 900] } }, seeds = Array.from({ length: 24 }, (_, i) => i + 1), res = {};
  const names = Object.keys(CASES), jobs = names.flatMap(k => { const set = CASES[k]; return [{ set, hazards: false }, { set, hazards: false, out: 1.5 }, { set, hazards: false, out: 3 }, ...seeds.map(seed => ({ set, seed }))]; }), all = await many(jobs), per = jobs.length / names.length;
  for (const [i, name] of names.entries()) { const r = all.slice(i * per, (i + 1) * per), u = r.slice(3), m = f => u.reduce((a, x) => a + f(x), 0) / u.length; res[name] = { calm: r[0], out15: r[1], out3: r[2], usual: { cut: m(x => x.cut), low: Math.min(...u.map(x => x.low)), ask: m(x => x.ask), peak: Math.max(...u.map(x => x.peak)), gens: m(x => x.gens), ration: m(x => x.ration), made: Object.fromEntries(L.map(([, , n]) => [n, m(x => x.made[n])])), err: Object.fromEntries(L.map(([, , n]) => { const a = m(x => x.made[n]); return [n, Math.sqrt(m(x => (x.made[n] - a) ** 2) / (u.length - 1)) / a]; })) } }; }
  const n = (x, k = 0) => x.toFixed(k).replace('.', ','), base = res['тока вдоволь, для сравнения'].usual.made, row = (c, x) => { const u = x.usual; return `| ${c} | ${n(x.calm.ask)} | ${n(x.calm.cut * 100)} % | ${n(u.cut * 100, 1)} % | ${L.map(([, , g]) => `${g} ${u.made[g] >= base[g] ? '+' : '−'}${n(Math.abs(u.made[g] / base[g] - 1) * 100)}`).join(', ')} | ${n(x.out3.low * 100)} % |`; };
  const now = res['верные числа, три реактора: так в модели'], ok = now.calm.cut === 0 && now.usual.cut <= 0.05 && ['металл', 'сплав', 'батареи', 'вода'].every(g => now.usual.made[g] >= base[g] * 0.95) && now.out15.ration === 0; console.log(ok ? 'power: the limits hold' : 'power: a limit is broken', JSON.stringify(now.usual.made));
  fs.writeFileSync(new URL('power.md', import.meta.url), `# Ток округа «Купол»: хватает ли и что встаёт первым

Статус: **26 декабря 2026.** Собрано \`power.mjs\`, руками не править. Каждая строка это 24 обычных мира по 40 суток и три спокойных. Решение моё, в игре тока у округа пока нет.

**Коротко.** У пяти линий Луны ток был занижен: у батарей в шестнадцать раз, у остальных от четверти до восьми раз. С верными числами двух реакторов не хватает
даже в спокойные сутки, и первой встаёт линия батарей «Севера». Поэтому в модели теперь три реактора по 210 МВт.

| Как считали | Просят в спокойном мире, МВт | Режут в спокойном мире | Режут в обычных мирах | Сколько сделано против «тока вдоволь», % | Сколько дали без одного реактора, худший час |
| --- | --- | --- | --- | --- | --- |
${Object.entries(res).map(([c, x]) => row(c, x)).join('\n')}

Пороги записаны до прогона: в спокойном мире не режут ни часа, в обычных режут не больше 5 % времени, металл, сплав, батареи и вода теряют не больше 5 %, а без одного
реактора полтора дня никто на Луне не садится на норму. **Три реактора ${ok ? 'проходят все' : 'проходят не все'}.** Случай двигает эти
проценты сам: ошибка среднего по 24 мирам ${L.map(([, , g]) => `${g} ${n(now.usual.err[g] * 100)}`).join(', ')} %. Поэтому от тока в таблице зависит только то, что ушло дальше двух таких ошибок: батареи и детали при двух реакторах.

## Очередь отключения

Раньше модель резала ток всем поровну. Так не делают: вода и теплицы кормят людей, а печь, которая остыла, трескается.

| Отключают | Кого | Полный ток, МВт |
| --- | --- | --- |
| первыми | линия батарей и сборка модулей «Севера» | 80 |
| вторыми | прессы «Севера» и «Печь 2» «Горна» | 150 |
| третьими | «Печь 1» «Горна» | 160 |
| последними | вода «Ледника», теплицы, забои, люди | 140 |

## Что исправлено

| Линия | Было, МВт | Стало | кВт·ч на килограмм | Откуда |
| --- | --- | --- | --- | --- |
| Батареи «Севера» | 4 | 64 | 12 | заводы, 7,5–16, как в городе: [источники](../anchors/sources.md) |
| «Печь 2», титан | 60 | 120 | 21 | [обзор](https://link.springer.com/doi/10.1007/s11837-017-2664-4): лучший опыт электролиза 21,5, обычный 33, завод Кролла около 50; [старая оценка](https://publications.drdo.gov.in/ojs/index.php/dsj/article/download/5966/3094) 25. Видел в выдаче поиска, сами статьи не открывал |
| Прессы «Севера» | 6 | 30 | 3,2 | как цеха «Ворот»; ковка 1,5, машина целиком 3,7 |
| Сборка модулей | 2 | 16 | 7,3 | как сборка «Ворот», догадка |
| Теплицы | 90 | 113 | 9 | половина от 18 станции: другую даёт солнце. Ночь на Луне длится две недели, модель её не считает |
`);
}
