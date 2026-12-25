// The books of the world: every source and every sink of mass, power and money, from one lived run. Run: node docs/world/books.mjs
import fs from 'node:fs';
import { World, read, plain } from './model.mjs';
const here = p => new URL(p, import.meta.url), T = 1000, DAYS = 60, W = plain(read());
const n = (x, d) => { const a = Math.abs(x), k = d ?? (a < 1 ? 2 : a < 10 ? 1 : 0); return (x < 0 ? '−' : '') + a.toFixed(k).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, ' '); };
class Books extends World { pay(a, b, sum) { const f = this.paid ??= {}, k = `${a}>${b}`; f[k] = (f[k] || 0) + Math.round(sum); super.pay(a, b, sum); } }
const SP = JSON.parse(fs.readFileSync(here('run.json'), 'utf8')).spread, w = new Books(read(), { seed: 9 }).warm(30); w.paid = {}; w.run(DAYS);
const L = w.ledger(); if (Object.values(L.gap).some(Boolean) || L.money || L.waste) throw new Error('the books do not close');
const good = Object.fromEntries(W.goods.map(g => [g.id, g.name])), name = id => w.P[id]?.name || id, ms = v => n(v / T / DAYS), now = w.held();
const mass = w.G.map(g => ({ g, made: w.led.made[g], dug: w.led.dug[g], inn: w.led.imported[g], eat: w.led.eaten[g], use: w.led.used[g], burn: w.led.burnt[g], lost: w.led.lost[g], out: w.led.exported[g], store: now[g] - w.start[g] }));
const all = k => mass.reduce((a, m) => a + m[k], 0), waste = Object.entries(w.sink).sort((a, b) => b[1] - a[1]);
const src = all('dug') + all('inn'), snk = all('use') + all('burn') + all('lost') + all('out') + waste.reduce((a, x) => a + x[1], 0) + all('store');
if (src !== snk) throw new Error(`mass ${src} ${snk}`);
const dug = w.d.places.flatMap(p => (p.lines || []).filter(l => !Object.keys(l.in || {}).length).map(l => ({ at: p.name, out: Object.keys(l.out)[0], id: l.id })));
const paid = Object.entries(w.paid).map(([k, v]) => { const [a, b] = k.split('>'); return { a, b, v: v / DAYS }; }).filter(x => x.v && x.a !== x.b), ext = 'внешний рынок';
const inn = paid.filter(x => x.a === ext).sort((a, b) => b.v - a.v), out = paid.filter(x => x.b === ext).sort((a, b) => b.v - a.v), sum = r => r.reduce((a, x) => a + x.v, 0), keep = Object.entries(w.money).filter(([k, v]) => k !== ext && Math.abs(v) > 1e4).sort((a, b) => b[1] - a[1]);
const power = w.d.places.filter(p => p.power).map(p => { const cap = (p.power.gens || []).reduce((a, g) => a + g.mw, 0), r = w.day.map(d => d.mw[p.id]).filter(Boolean), mean = i => r.reduce((a, x) => a + x[i], 0) / (r.length || 1); return { p, cap, ask: SP.power_ask[p.id] ?? mean(0), got: mean(1), min: Math.min(...r.map(x => x[2])) }; });
fs.writeFileSync(here('books.md'), `# Откуда берутся и куда уходят вес, ток и деньги

Статус: **v3, 25 декабря 2026.** Собрано \`books.mjs\` из мира 9 за ${DAYS} суток, руками не править. Правило проекта: вес и деньги не появляются и не
исчезают вне названного места. Здесь все такие места. В игре их должно быть ровно столько же: всё, чего нет в этих таблицах, ошибка.

## Вес

За сутки в мир входит ${n(src / T / DAYS)} т и столько же выходит или ложится на склад. Сошлось до килограмма.

Входов ${mass.filter(m => m.dug).length + mass.filter(m => m.inn).length}. Через врата: ${mass.filter(m => m.inn).map(m => `${good[m.g]}, ${ms(m.inn)} т`).join('; ')}. Остальное добыто на месте:

| Что | Т в сутки | Где берут |
| --- | --- | --- |
${mass.filter(m => m.dug).sort((a, b) => b.dug - a.dug).map(m => `| ${good[m.g]} | ${ms(m.dug)} | ${[...new Set(dug.filter(d => d.out === m.g).map(d => d.at))].join(', ')} |`).join('\n')}

Еда и лекарства здесь тоже добыча: воду и свет полей планеты модель не считает.

**Выходы**

| Куда | Т в сутки | Что |
| --- | --- | --- |
| Через врата | ${ms(all('out'))} | ${mass.filter(m => m.out).sort((a, b) => b.out - a.out).map(m => `${good[m.g]} ${ms(m.out)}`).join(', ')} |
| В двигатели и реакторы | ${ms(all('burn'))} | ${mass.filter(m => m.burn).sort((a, b) => b.burn - a.burn).map(m => `${good[m.g]} ${ms(m.burn)}`).join(', ')} |
| Людям и машинам | ${ms(all('use'))} | ${mass.filter(m => m.use).sort((a, b) => b.use - a.use).map(m => `${good[m.g]} ${ms(m.use)}`).join(', ')} |
| Потеряно | ${ms(all('lost'))} | ${mass.filter(m => m.lost).map(m => `${good[m.g]} ${ms(m.lost)}`).join(', ') || 'ничего'} |
${waste.map(([k, v]) => `| Отвал: ${k} | ${ms(v)} | |`).join('\n')}
| На склады | ${ms(all('store'))} | разница запасов за ${DAYS} суток |

Украденное не исчезает: его продают в «Куполе», и оно снова в этих таблицах.

## Ток

| Место | Может дать, МВт | Просят в среднем | Сколько дали в худший час, из двенадцати миров |
| --- | --- | --- | --- |
${power.filter(x => x.cap).map(x => `| ${x.p.name} | ${n(x.cap)} | ${n(x.ask)} | ${SP.power_worst[x.p.id] >= 1 ? 'всё' : n(SP.power_worst[x.p.id] * 100, 0) + ' %'} |`).join('\n')}

У «Ворот» два плеча, и каждое тянет всю станцию. Ток не копится: что не взяли, то не сделали. Выходит он теплом там же, где работал.
У «Купола» три реактора на весь округ. Встал один, и ток отключают по очереди: сначала линия батарей и сборка модулей «Севера», потом прессы и «Печь 2»,
потом «Печь 1». Вода, теплицы и люди последними. Сколько это стоит: [moon/power.md](moon/power.md).

## Деньги

Деньги входят и выходят в одном месте: через врата. Внутри мира их никто не печатает.

| Вход | Кредитов в сутки | Выход | Кредитов в сутки |
| --- | --- | --- | --- |
${Array.from({ length: Math.max(Math.min(inn.length, 6), Math.min(out.length, 6)) }, (_, i) => `| ${inn[i] ? name(inn[i].b) : ''} | ${inn[i] ? n(inn[i].v) : ''} | ${out[i] ? name(out[i].a) : ''} | ${out[i] ? n(out[i].v) : ''} |`).join('\n')}
| **Всего** | **${n(sum(inn))}** | **Всего** | **${n(sum(out))}** |

У кого за ${DAYS} суток прибавилось или убавилось, млн кредитов: ${keep.map(([k, v]) => `${name(k)} ${v > 0 ? '+' : ''}${n(v / 1e6, 1)}`).join(', ')}.

Мир ни богатеет, ни беднеет: в двенадцати мирах за сутки остаётся в среднем ${n(SP.money_in_minus_out[0] / 1e6, 1)} млн, от ${n(SP.money_in_minus_out[1] / 1e6, 1)} до ${n(SP.money_in_minus_out[2] / 1e6, 1)}. Бюджетов в модели нет: кто накопил,
не тратит, кто в минусе, покупает дальше.

Десять самых больших платежей внутри мира, кредитов в сутки:

| Кто платит | Кому | Сколько |
| --- | --- | --- |
${paid.filter(x => x.a !== ext && x.b !== ext).sort((a, b) => b.v - a.v).slice(0, 10).map(x => `| ${name(x.a)} | ${name(x.b)} | ${n(x.v)} |`).join('\n')}

## Что из этого взять игре

1. У каждой строки должно быть событие в журнале ядра: добыто, ввезено, съедено, сожжено, в отвал, вывезено. Других способов изменить вес нет.
2. Деньги заводит только внешний рынок. Награда игроку это чей-то платёж: у заказчика убыло столько же.
3. Чего в игре сейчас нет в этих таблицах: сплав порта «Купола», новые «Ржавые» на каждый налёт, пайки и батареи в автоматах ([страница игры](game.md)).
`);
console.log('books.md: in', n(src / T / DAYS), 't/day, money in', n(sum(inn)), 'out', n(sum(out)));
