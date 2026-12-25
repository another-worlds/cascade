// Is there enough power on the Moon? The same worlds with other numbers of the lines and reactors. Run: node docs/world/moon/power.mjs
// Limits written before the first run (26 December, 02:10): a calm world never cuts; 24 usual worlds cut 5 % of the hours or less and lose 5 % or less of
// metal, alloy, cells and water against a world with power to spare; one reactor out for 1.5 days puts nobody on the Moon on a ration.
import fs from 'node:fs';
import { fork } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { World, read, plain } from '../model.mjs';
import { HALF } from '../jobs.mjs';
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
  const many = async jobs => { const n = Math.min(HALF, jobs.length), parts = Array.from({ length: n }, () => []), out = []; jobs.forEach((j, i) => parts[i % n].push([i, j])); await Promise.all(parts.map(p => new Promise((ok, no) => { const c = fork(fileURLToPath(import.meta.url)); c.on('message', x => { x.forEach((y, i) => out[p[i][0]] = y); ok(); }); c.on('exit', e => e && no(new Error('exit ' + e))); c.send(p.map(x => x[1])); }))); return out; };
  const OLD = { 'sever.cells': 4, 'sever.press': 6, 'sever.assembly': 2, 'gorn.ti': 60, 'farm.grow': 90 }, CASES = { 'прежние числа, два реактора': { ...OLD, gens: [210, 210] }, 'верные числа, два реактора': { gens: [210, 210] }, 'верные числа, три реактора: так в модели': {}, 'тока вдоволь, для сравнения': { gens: [900, 900] } }, seeds = Array.from({ length: 24 }, (_, i) => i + 1), res = {};
  const names = Object.keys(CASES), jobs = names.flatMap(k => { const set = CASES[k]; return [{ set, hazards: false }, { set, hazards: false, out: 1.5 }, { set, hazards: false, out: 3 }, ...seeds.map(seed => ({ set, seed }))]; }), all = await many(jobs), per = jobs.length / names.length;
  for (const [i, name] of names.entries()) { const r = all.slice(i * per, (i + 1) * per), u = r.slice(3), m = f => u.reduce((a, x) => a + f(x), 0) / u.length; res[name] = { calm: r[0], out15: r[1], out3: r[2], usual: { cut: m(x => x.cut), low: Math.min(...u.map(x => x.low)), ask: m(x => x.ask), peak: Math.max(...u.map(x => x.peak)), gens: m(x => x.gens), ration: m(x => x.ration), made: Object.fromEntries(L.map(([, , n]) => [n, m(x => x.made[n])])), err: Object.fromEntries(L.map(([, , n]) => { const a = m(x => x.made[n]); return [n, Math.sqrt(m(x => (x.made[n] - a) ** 2) / (u.length - 1)) / a]; })) } }; }
  const n = (x, k = 0) => x.toFixed(k).replace('.', ','), NOW = 'верные числа, три реактора: так в модели', now = res[NOW], far = res['тока вдоволь, для сравнения'].usual, goods = L.map(x => x[2]);
  const against = (u, g) => { const d = u.made[g] / far.made[g] - 1, e = Math.hypot(u.err[g], far.err[g]), t = `${g} ${d < 0 ? '−' : '+'}${n(Math.abs(d) * 100)}`; return Math.abs(d) > 2 * e && u !== far ? `**${t}**` : t; }; // bold: further than two errors
  const row = (c, x) => `| ${c} | ${n(x.calm.ask)} | ${n(x.calm.cut * 100)} % | ${n(x.usual.ask)} | ${n(x.usual.cut * 100, 1)} % | ${goods.map(g => against(x.usual, g)).join(', ')} | ${n(x.out3.low * 100)} % |`;
  const ok = now.calm.cut === 0 && now.usual.cut <= 0.05 && ['металл', 'сплав', 'батареи', 'вода'].every(g => now.usual.made[g] >= far.made[g] * 0.95) && now.out15.ration === 0; console.log(ok ? 'power: the limits hold' : 'power: a limit is broken', JSON.stringify(Object.fromEntries(Object.entries(res).map(([k, x]) => [k, [x.calm.ask, x.calm.cut, x.usual.ask, x.usual.cut, x.usual.peak].map(v => +v.toFixed(3))]))));
  const W = plain(read()), lines = W.places.filter(p => p.body === 'moon').flatMap(p => (p.lines || []).map(l => ({ ...l, at: p.short, key: p.id + '.' + l.id }))), kwh = (l, mw = l.mw) => mw * 24 / (l.t_day * Object.values(l.out).reduce((a, b) => a + b, 0)), sum = k => n(lines.filter(l => (l.shed || 0) === k).reduce((a, l) => a + l.mw, 0)), who = k => lines.filter(l => (l.shed || 0) === k).map(l => `«${l.name}», ${l.at}`).join('; ');
  const why = { 'sever.cells': 'заводы, 7,5–16, как в городе: [источники](../anchors/sources.md)', 'gorn.ti': '[обзор](https://link.springer.com/doi/10.1007/s11837-017-2664-4): лучший опыт электролиза 21,5, обычный 33, завод Кролла около 50; [старая оценка](https://publications.drdo.gov.in/ojs/index.php/dsj/article/download/5966/3094) 25. Взят лучший: через четыреста лет он станет обычным. Числа видны в выдаче поиска, сами статьи не открыты', 'sever.press': 'как цеха «Ворот»; ковка 1,5, машина целиком 3,7', 'sever.assembly': 'как сборка «Ворот», догадка', 'farm.grow': 'половина от 18 станции: другую даёт солнце. Ночь на Луне длиннее суток, модель её не считает' };
  fs.writeFileSync(new URL('power.md', import.meta.url), `# Ток округа «Купол»: хватает ли и что встаёт первым

Статус: **26 декабря 2026.** Собрано \`power.mjs\` вместе с таблицами, руками не править. Каждая строка это ${seeds.length} обычных мира по ${DAYS} суток и три спокойных. Решение моё, в игре
тока у округа пока нет.

**Коротко.** У пяти линий Луны ток был занижен, у батарей в шестнадцать раз. С верными числами двух реакторов ${res['верные числа, два реактора'].calm.cut > 0 || res['верные числа, два реактора'].usual.cut > 0.05 ? 'не хватает: ток режут ' + n(res['верные числа, два реактора'].calm.cut * 100) + ' % времени в спокойном мире и ' + n(res['верные числа, два реактора'].usual.cut * 100) + ' % в обычных' : 'хватает'}. Первой встаёт линия батарей
«Севера». Поэтому в модели три реактора по 210 МВт. Просят в среднем ${n(now.usual.ask)} МВт из 630; без одного реактора остаётся 420.

| Как считали | Просят в спокойном мире, МВт | Режут | Просят в обычных | Режут | Сделано против «тока вдоволь», %; жирное дальше двух ошибок | Дали без одного реактора, худший час |
| --- | --- | --- | --- | --- | --- | --- |
${Object.entries(res).map(([c, x]) => row(c, x)).join('\n')}

Пороги записаны до прогона: в спокойном мире не режут ни часа, в обычных режут не больше 5 % времени, металл, сплав, батареи и вода теряют не больше 5 %, а без одного
реактора полтора дня никто на Луне не садится на норму. **Три реактора ${ok ? 'проходят все' : 'проходят не все'}.** Ошибка среднего у одной строки: ${goods.map(g => `${g} ${n(far.err[g] * 100)}`).join(', ')} %.

Линия просит ток только под ту работу, на которую у неё есть сырьё (исправлено 26 декабря, до этого пустая линия просила полный).

## Очередь отключения

Раньше модель резала ток всем поровну. Так не делают: вода и теплицы кормят людей, а печь, которая остыла, трескается.

| Отключают | Кого | Полный ток, МВт |
| --- | --- | --- |
${[[3, 'первыми'], [2, 'вторыми'], [1, 'третьими'], [0, 'последними']].map(([k, t]) => `| ${t} | ${who(k)}${k ? '' : '; люди'} | ${sum(k)} |`).join('\n')}

## Что исправлено

| Линия | Было, МВт | Стало | кВт·ч на килограмм | Откуда |
| --- | --- | --- | --- | --- |
${lines.filter(l => OLD[l.key]).sort((a, b) => b.mw / OLD[b.key] - a.mw / OLD[a.key]).map(l => `| «${l.name}», ${l.at} | ${OLD[l.key]} | ${l.mw} | ${n(kwh(l), 1)}, было ${n(kwh(l, OLD[l.key]), 1)} | ${why[l.key]} |`).join('\n')}
`);
}
