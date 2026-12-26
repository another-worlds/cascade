// When the money is gone: a trouble goes on as money where it has stopped as tonnes. One guess is moved, how many days of spending a place has put by. Run: node docs/world/budget.mjs
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { World, read, plain } from './model.mjs';
import { pool } from './jobs.mjs';
const T = 1000, DAYS = 90, WORLDS = 8, SHUT = 20, R = [null, 10, 5, 0]; // days put by; null: the rule is off
const live = ({ seed, res, shut, calm }) => {
  const raw = read(); raw.rules.budget_days[0] = res === null ? 0 : 10; raw.rules.budget_reserve[0] = res || 0; const w = new World(raw, { seed, hazards: !calm, shocks: shut ? [{ day: 5, kind: 'close', at: 'out', days: SHUT, name: 'врата не отвечают' }] : [] }).warm(30); const own0 = w.own(w.P.gate); w.run(DAYS);
  const L = w.ledger(); if (Object.values(L.gap).some(Boolean) || L.money) throw new Error('the books do not close'); const f = (a, g) => (w.flow[`${a}>gate:${g}`]?.kg || 0) / T / DAYS, price = g => w.day.reduce((a, d) => a + d.price.kupol[g], 0) / DAYS, poor = w.events.filter(e => e.kind === 'денег нет' && e.t > 0);
  return { own: (w.own(w.P.gate) - own0) / 1e6, poor: poor.reduce((a, e) => a + ((e.end ?? w.t) - e.t) / 24, 0), at: [...new Set(poor.map(e => e.at))], first: poor.length ? poor[0].t / 24 : null, hull: w.P.gate.lines.find(l => l.id === 'yard').sum / T / DAYS, belt: f('arch', 'metal'), moon: f('kupol', 'metal') + f('gorn', 'metal'), alloy: f('kupol', 'alloy'), palloy: price('alloy'), pmetal: price('metal'), wares: w.led.used.wares / T / DAYS };
};
if (process.send) process.on('message', m => process.send(live(m), () => process.disconnect()));
else {
  const n = (x, d = 0) => (x < 0 ? '−' : '') + Math.abs(x).toFixed(d).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, ' '), S = Array.from({ length: WORLDS }, (_, i) => i + 1), jobs = [0, 1].flatMap(shut => R.flatMap(res => S.map(seed => ({ seed, res, shut })))), still = await pool(fileURLToPath(import.meta.url), S.slice(0, 4).map(seed => ({ seed, res: null, shut: 0, calm: true }))), r = await pool(fileURLToPath(import.meta.url), jobs), part = (s, i) => r.slice((s * R.length + i) * WORLDS, (s * R.length + i + 1) * WORLDS), mean = (a, k) => a.reduce((x, y) => x + y[k], 0) / a.length;
  const cell = (s, i, k, d = 0) => { const a = part(s, i), b = part(s, 0); if (!i) return n(mean(a, k), d); const up = a.filter((x, j) => x[k] > b[j][k] + 1e-9).length, down = a.filter((x, j) => x[k] < b[j][k] - 1e-9).length; return `${n(mean(a, k), d)}${up + down ? ` (${up}, ${down})` : ' (так же)'}`; }, name = ['правила нет', 'отложено 10 суток: так в модели', 'отложено 5 суток', 'не отложено ничего'];
  const table = s => R.map((_, i) => `| ${name[i]} | ${cell(s, i, 'poor')} | ${cell(s, i, 'hull')} | ${cell(s, i, 'belt')} | ${cell(s, i, 'moon')} | ${cell(s, i, 'alloy')} | ${cell(s, i, 'palloy')} | ${cell(s, i, 'wares')} |`).join('\n'), H = '| Сколько отложено у станции | Суток без денег из 90 | Корпусов, т в сутки | Металла из пояса, т | Металла с Луны, т | Сплава с Луны, т | Цена сплава в «Куполе», кр | Товаров людям, т |\n| --- | --- | --- | --- | --- | --- | --- | --- |';
  const last = part(1, 3), base = part(1, 0), pc = k => Math.round((1 - mean(last, k) / mean(base, k)) * 100), W = plain(read()), gate = W.places.find(p => p.id === 'gate'), who = [...new Set(r.flatMap(x => x.at))].map(id => W.places.find(p => p.id === id).short);
  fs.writeFileSync(new URL('budget.md', import.meta.url), `# Когда кончаются деньги

Статус: **v1, 26 декабря 2026, предложение Клода.** Собрано \`budget.mjs\`, руками не править. До сегодняшней ночи у мест не было дна: они покупали в долг без конца, и беда доходила только тоннами.

## Правило

- **Свои деньги это кошелёк и транзит на складе.** Кассеты «Воротам» не принадлежат, станция их только передаёт. Раньше казалось, что она должна два миллиарда: на деле это были кассеты, купленные и ещё не отданные.
- **У места отложено десять суток своих трат.** Кончилось, и люди берут меньше вещей, а верфь строит медленнее, вплоть до ${n(W.rules.budget_floor * 100)} % обычного. Воды, еды и лекарств это не касается.
- **Чей хозяин, того и кошелёк.** «Архипелаг» живёт на деньги «Ворот», посёлки Луны на деньги «Купола», «Тишину» и «Кордон» держит казна.

## Обычные девяносто суток

${H}
${table(0)}

## Врата молчат двадцать суток

Гиганты не приходят, станция не зарабатывает на передаче кассет.

${H}
${table(1)}

По ${WORLDS} мирам, в скобках в скольких мирах стало больше и меньше, чем без правила.

## Что из этого следует

- **Одно число решает, дойдёт ли беда до Луны: сколько у станции отложено.** С запасом на десять суток обычный мир правила почти не замечает: без денег станция сидела в ${part(0, 1).filter(x => x.poor > 0).length} мире из ${WORLDS}, ${n(Math.max(...part(0, 1).map(x => x.poor)))} суток. Без запаса те же двадцать суток тишины у врат это минус ${pc('hull')} % корпусов, минус ${pc('belt')} % металла из
  пояса, минус ${pc('alloy')} % сплава с Луны, и сплав в «Куполе» дешевле на ${pc('palloy')} %.
- **Это вторая волна, медленная.** Тонны кончаются за дни, деньги за недели. За вечер игры её не застать, зато её видно в цене: сплав на Луне дешевеет без всякой беды на Луне.
- **Первой беднеет станция.** Во всех прогонах без денег сидели: ${who.map(x => `«${x.replace(/[«»]/g, '')}»`).join(', ')}. Почти всю прибыль станции съедают обычные беды: в спокойном мире она за ${DAYS} суток откладывает ${n(still.reduce((a, x) => a + x.own, 0) / still.length)} млн кр, в обычных в среднем ${n(mean(part(0, 0), 'own'))}, от ${n(Math.min(...part(0, 0).map(x => x.own)))} до ${n(Math.max(...part(0, 0).map(x => x.own)))}.

## Чего здесь нет

- Кредита, процентов и налогов. Кто даёт в долг станции, не решено.
- Людей без работы: верфь строит медленнее, а зарплаты те же.
- Запас в десять суток это догадка, источника нет.
`);
  console.log('budget.md', R.map((x, i) => `${x}: hull ${n(mean(part(1, i), 'hull'))}, alloy ${n(mean(part(1, i), 'alloy'))}`).join('; '), who.join(' '));
}
