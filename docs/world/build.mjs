// Lives the usual world once and writes what it did: chronicle.json (every event), chronicle.md
// (the chains, for people) and run.json (what goes where on a usual day: the mean of twelve such worlds, for
// one world alone may hold the mine captured half of the time). node docs/world/build.mjs
import fs from 'node:fs';
import { fork } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { World, read, plain } from './model.mjs';

const SEED = +(process.argv[2] || 9), WARM = 30, DAYS = 60, here = f => new URL('./' + f, import.meta.url), raw = read(), d = plain(raw);
// one of the twelve: its flows, trips and lines, the money that stayed, the worst hour of every power net
const live = seed => {
  const w = new World(raw, { seed }).warm(WARM), low = {}, ask = {}, n = Math.round(DAYS * 24 / w.h); for (let i = 0; i < n; i++) { w.step(); for (const p of Object.values(w.P)) if (p.asked > 0 && p.gens?.length) { low[p.id] = Math.min(low[p.id] ?? 9, p.mw / p.asked); ask[p.id] = (ask[p.id] || 0) + p.asked / n; } }
  const L = w.ledger(), per = x => x / 1000 / DAYS, map = (o, f) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, f(v)])); if (Object.values(L.gap).some(Boolean) || L.money) throw new Error('the books do not close');
  return { flow: map(w.flow, f => ({ t: per(f.kg), by: Object.keys(f.by) })), trips: map(w.trips, x => x / DAYS), lines: Object.fromEntries(Object.values(w.P).flatMap(p => p.lines.map(l => [`${p.id}:${l.id}`, per(l.sum)]))), poured: Object.fromEntries(Object.values(w.P).filter(p => p.poured).map(p => [p.id, per(p.poured)])), net: -w.money['внешний рынок'] / DAYS, low, ask, held: w.events.filter(e => e.kind === 'захват').reduce((a, e) => a + Math.max(0, ((e.end ?? w.t) - Math.max(0, e.t)) / 24), 0) };
};
if (process.send) process.on('message', seed => process.send(live(seed), () => process.disconnect()));
else {
const job = m => new Promise((ok, no) => { const c = fork(fileURLToPath(import.meta.url)); c.on('message', ok); c.on('error', no); c.on('exit', e => e && no(new Error('exit ' + e))); c.send(m); }), dozen = await Promise.all(Array.from({ length: 12 }, (_, i) => job(i + 1)));
const mean = (part, k, f = x => x) => dozen.reduce((a, x) => a + (x[part][k] === undefined ? 0 : f(x[part][k])), 0) / 12, keys = part => [...new Set(dozen.flatMap(x => Object.keys(x[part])))];
const w = new World(raw, { seed: SEED }).warm(WARM).run(DAYS), L = w.ledger();
if (Object.values(L.gap).some(Boolean) || L.money) throw new Error('the books do not close');
const E = w.events, by = new Map(E.map(e => [e.id, e])), root = e => { let x = e, n = 0; while (x.cause && by.has(x.cause) && n++ < 50) x = by.get(x.cause); return x.id; };
const when = t => { const m = Math.round(t * 60), day = Math.floor(m / 1440), r = ((m % 1440) + 1440) % 1440; return { day: day + 1, time: `${String(Math.floor(r / 60)).padStart(2, '0')}:${String(r % 60).padStart(2, '0')}` }; };
const over = /^(починили|порт открыт|запас вернулся|линия пошла|норму сняли|очередь прошла|вода кораблям есть|ток есть|отбили|дошёл)$/;
const rows = E.map(e => ({ id: e.id, ...when(e.t), kind: e.kind, at: e.at, text: e.text, cause: e.cause, root: root(e), people: e.people, good: e.good, until: e.end == null ? null : when(e.end) }));
fs.writeFileSync(here('chronicle.json'), '{\n"about": "Events of the usual world, seed ' + SEED + ', ' + DAYS + ' days after ' + WARM + ' days of life. cause = the id of the event that led to this one, root = the first event of the chain, people = how many live there. Made by build.mjs.",\n"events": [\n' + rows.map(r => JSON.stringify(r)).join(',\n') + '\n]}\n');

const chains = new Map(); for (const r of rows) (chains.get(r.root) || chains.set(r.root, []).get(r.root)).push(r);
const list = [...chains.values()].filter(c => c[0].day > 0 && c.length > 2).map(c => ({ c, bad: c.filter(e => !over.test(e.kind)), places: new Set(c.map(e => e.at)) }))
  .map(x => ({ ...x, people: [...x.places].reduce((a, p) => a + (d.places.find(q => q.id === p)?.people || 0), 0) })).filter(x => x.bad.length > 1).sort((a, b) => b.places.size - a.places.size || b.bad.length - a.bad.length);
const name = id => d.places.find(p => p.id === id)?.short || id, kinds = {}; for (const r of rows) if (r.day > 0) kinds[r.kind] = (kinds[r.kind] || 0) + 1;
const line = (e, c) => `- **${e.day}-е сутки, ${e.time}.** ${e.text}${e.cause && e.cause !== c[0].id && by.get(e.cause) ? ` ← ${e.cause}` : ''} \`${e.id}\``;
const md = [`# Летопись: ${DAYS} суток обычного мира`, '', `Собрано \`build.mjs\`, руками не править. Мир прожил ${WARM} суток, потом начался первый день; зерно ${SEED}. Здесь только факты`,
  'модели: где, когда, что, из-за чего. Число в конце строки это номер события в [chronicle.json](chronicle.json), стрелка показывает его причину,', 'если это не первое событие цепочки.', '',
  `Всего событий ${rows.filter(r => r.day > 0).length}: ${Object.entries(kinds).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(', ')}.`, '', '## Цепочки', '',
  'Сначала те, что задели больше мест.', '', '| № | Сутки | С чего началось | Самое дальнее, до чего дошло | Мест | Людей |', '| --- | --- | --- | --- | --- | --- |',
  ...list.slice(0, 14).map(({ c, bad, places, people }, i) => { const far = bad.filter(e => e.id !== c[0].id).sort((a, b) => ((b.people || 0) - (a.people || 0)) || (b.day - a.day))[0] || c[0]; return `| ${i + 1} | ${c[0].day}–${c.at(-1).day} | ${c[0].text} | ${far.text} | ${places.size} | ${people.toLocaleString('ru')} |`; }), '',
  ...list.slice(0, 14).flatMap(({ c, places, people }, i) => [`### ${i + 1}. ${c[0].text}`, '', `Мест: ${places.size} (${[...places].map(name).join(', ')}). Живут там ${people.toLocaleString('ru')} человек.`, '', ...c.slice(0, 16).map(e => line(e, c)), ...(c.length > 16 ? [`- …и ещё ${c.length - 16}`] : []), ''])];
fs.writeFileSync(here('chronicle.md'), md.join('\n').trimEnd() + '\n');

const flow = keys('flow').map(k => { const f = { kg: mean('flow', k, x => x.t) * 1000 * DAYS, by: Object.fromEntries(dozen.flatMap(x => x.flow[k]?.by || []).map(q => [q, 1])) }; const [way, good] = k.split(':'), [a, b] = way.split('>'); return { a, b, good, t_day: +(f.kg / 1000 / DAYS).toPrecision(3), by: Object.keys(f.by) }; }).sort((a, b) => b.t_day - a.t_day);
const trips = keys('trips').map(k => { const n = mean('trips', k) * DAYS; const [ship, way] = k.split(':'), [a, b] = way.split('>'); return { ship, a, b, per_day: +(n / DAYS).toPrecision(3) }; }).sort((a, b) => b.per_day - a.per_day);
const lines = Object.values(w.P).flatMap(p => p.lines.map(l => ({ at: p.id, line: l.id, name: l.name, t_day: +(mean('lines', `${p.id}:${l.id}`)).toPrecision(3), load: +(mean('lines', `${p.id}:${l.id}`) / (l.t_day * Object.values(l.out).reduce((a, b) => a + b, 0))).toFixed(2) })));
const water = Object.fromEntries(keys('poured').map(k => [k, Math.round(mean('poured', k))])), span = f => { const x = dozen.map(f); return [x.reduce((a, b) => a + b, 0) / 12, Math.min(...x), Math.max(...x)].map(Math.round); };
const out = { about: `What the world of world.json does in ${DAYS} usual days. flow, trips, lines, ship_water_t_day: the mean of worlds 1-12, t_day = tonnes a day; spread: mean, least and most of the twelve; daily and money_day: world ${SEED}, the one of the chronicle. Made by build.mjs.`, days: DAYS, spread: { money_in_minus_out: span(x => x.net), mine_held_days: span(x => x.held), power_ask: Object.fromEntries(keys('ask').map(k => [k, Math.round(dozen.reduce((a, x) => a + x.ask[k], 0) / dozen.length)])), power_worst: Object.fromEntries(keys('low').map(k => [k, +Math.min(...dozen.map(x => x.low[k] ?? 9)).toFixed(2)])) }, flow, trips, lines, ship_water_t_day: water, money_day: Object.fromEntries(Object.entries(w.money).map(([k, v]) => [k, Math.round(v / DAYS)])), daily: w.day.map(x => ({ day: x.day, fill: Object.fromEntries(Object.entries(x.stock).map(([p, s]) => [p, Object.fromEntries(Object.entries(s).map(([g, kg]) => [g, +(kg / w.P[p].cap[g]).toFixed(2)]))])), price: x.price })) };
fs.writeFileSync(here('run.json'), `{\n${Object.entries(out).map(([k, v]) => JSON.stringify(k) + ': ' + (Array.isArray(v) ? '[\n' + v.map(x => JSON.stringify(x)).join(',\n') + '\n]' : JSON.stringify(v))).join(',\n')}\n}\n`);
// the table of README.md between its two marks
const sum = (at, good, way) => flow.filter(f => f[way] === at && f.good === good).reduce((a, f) => a + f.t_day, 0), q = x => x >= 1e6 ? (x / 1e6).toFixed(2).replace('.', ',') + ' млн' : x >= 1e4 ? Math.round(x / 1e3) + ' тыс.' : x >= 1e3 ? (x / 1e3).toFixed(1).replace('.', ',') + ' тыс.' : x >= 10 ? String(Math.round(x)) : x.toFixed(1).replace('.', ',');
const gname = Object.fromEntries(d.goods.map(g => [g.id, g.name])), top = (at, way) => { const o = {}; for (const f of flow) if (f[way] === at) o[f.good] = (o[f.good] || 0) + f.t_day; return Object.entries(o).filter(x => x[1] >= 0.5).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([g, t]) => `${gname[g]} ${q(t)}`).join(', ') || '–'; }, calls = at => trips.filter(t => t.a === at || t.b === at).reduce((a, t) => a + t.per_day, 0);
const table = ['| Место | Людей | Отдаёт, т в сутки | Получает, т в сутки | Рейсов в сутки, туда и обратно |', '| --- | --- | --- | --- | --- |', ...d.places.map(p => `| ${p.name} | ${p.outside ? '–' : p.people.toLocaleString('ru')} | ${top(p.id, 'a')} | ${top(p.id, 'b')} | ${Math.round(calls(p.id))} |`)].join('\n');
const R = fs.readFileSync(here('README.md'), 'utf8'), m1 = '<!-- table: made by build.mjs -->', m2 = '<!-- /table -->', i1 = R.indexOf(m1), i2 = R.indexOf(m2); if (i1 > 0 && i2 > i1) fs.writeFileSync(here('README.md'), R.slice(0, i1 + m1.length) + '\n\n' + table + '\n\n' + R.slice(i2));
console.log(`events ${rows.length}, chains ${list.length}, flows ${flow.length}`, JSON.stringify(out.spread));
}
