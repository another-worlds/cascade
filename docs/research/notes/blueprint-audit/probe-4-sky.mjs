// Проба 4, город: что будет, если потоки машин буквально заменить потоками кораблей?
// Спрос берётся из счёта города (ветка blueprint-world), дальше только арифметика.
// Условие, записанное до запуска: замена «одна машина, один корабль» держится, если
// посадки занимают не больше 5 % крыш, а в небе одновременно не больше 1 000 судов.
//   node probe-4-sky.mjs <папка apps/mvp/blueprint ветки blueprint-world>
import {pathToFileURL} from 'node:url';
import {readFileSync} from 'node:fs';
const dir = process.argv[2], {createCity} = await import(pathToFileURL(`${dir}/city/flow.mjs`).href), {days} = await import(pathToFileURL(`${dir}/city/market.mjs`).href);
const plan = JSON.parse(readFileSync(`${dir}/city/city.json`, 'utf8')), city = createCity(plan), B = plan.parcels.map((p) => p.box);
const roofs = plan.parcels.reduce((s, p) => s + (p.box[2] - p.box[0]) * (p.box[3] - p.box[1]), 0), W = [Math.min(...B.map((b) => b[0])), Math.max(...B.map((b) => b[2])), Math.min(...B.map((b) => b[1])), Math.max(...B.map((b) => b[3]))];
console.log(`корпусов ${B.length}, крыш ${(roofs / 1e6).toFixed(2)} км², город ${((W[1] - W[0]) / 1000).toFixed(1)} × ${((W[3] - W[2]) / 1000).toFixed(1)} км, жителей ${Math.round(city.people)}`);
// Полёт 5,4 км: средняя поездка этого города по прямой. Остальное догадки, так и отмечено в документе: 40 м/с, 60 с на взлёт с посадкой, площадка занята 3 мин,
// площадка с полосой безопасности 30 × 30 м для малого судна.
const G = {trip: 5417, v: 40, ends: 60, pad: 180, side: 30}, air = G.trip / G.v + G.ends;
const show = (name, n, side = G.side, hold = G.pad) => { const pads = n / 3600 * hold / 0.7, m2 = pads * side * side; console.log(`${name}: ${Math.round(n)} рейсов в час, в небе сразу ${Math.round(n * air / 3600)}, площадок ${Math.ceil(pads)}, это ${(m2 / roofs * 100).toFixed(1)} % крыш, посадка раз в ${(3600 / n).toFixed(2)} с`); };
for (const [name, s] of [['7:00', {hour: 7}], ['12:00', {hour: 12}]]) { const d = city.demand(s), men = d.commute + d.shop; console.log(`— ${name}: людей в пути ${Math.round(men)} в час, грузовиков ${Math.round(d.trucks)}`); show('  каждая легковая стала судном', men * 0.26 / 1.4); show('  весь автобус стал челноком на 40', men * 0.62 / 40); show('  каждый грузовик стал судном', d.trucks); }
const need = Object.values(days(city, {})).map((g) => [g.name, g.need]), t = need.reduce((s, [, v]) => s + v, 0);
console.log(`груз города: ${need.map(([n, v]) => `${n} ${Math.round(v)}`).join(', ')} т/сут, вместе ${Math.round(t)}`);
for (const [name, load, side, hold] of [['малое судно, 4 т', 4, 30, 900], ['грузовик M, 60 т', 60, 90, 3600], ['челнок, 1 500 т', 1500, 300, 5400]]) show(`  весь груз возит ${name}`, t / load / 24, side, hold);
