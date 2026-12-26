// What the rest of the planet must have, from what the world takes of it. Writes land.md.
import fs from 'node:fs';
import { read, plain } from './model.mjs';
const w = plain(read()), run = JSON.parse(fs.readFileSync(new URL('./run.json', import.meta.url), 'utf8')), land = w.places.find(p => p.id === 'land'), all = w.places.reduce((a, p) => a + p.people, 0), n = (x, k = 0) => x.toFixed(k).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
const sum = (f, g) => run.flow.filter(x => f(x) && (!g || x.good === g)).reduce((a, x) => a + x.t_day, 0), food = ['north', 'south'].reduce((a, l) => a + run.lines.find(x => x.line === l).t_day, 0), R = w.bodies[0].radius_km;
const ha = food * 365 / 4.182, km2 = ha / 100, N = { food, km2, r: Math.sqrt(km2 / Math.PI), share: km2 / (4 * Math.PI * R * R) * 100, farmers: all / 164, hands: land.people * 325 / 671, cities: land.people / 671000, flights: run.trips.filter(t => (t.a === 'land' || t.b === 'land') && t.ship === 'feeder').reduce((a, t) => a + t.per_day, 0), wares: sum(x => x.b === 'land', 'wares'), up: sum(x => x.a === 'land' && x.b === 'gate', 'food'), city: sum(x => x.a === 'land' && x.b === 'city', 'food'), water: run.ship_water_t_day.land, far: Math.PI * R };
fs.writeFileSync(new URL('./land.md', import.meta.url), `# «Остальная планета»: что там обязано быть

Статус: **v2, 25 декабря 2026, предложение Клода.** Собрано \`land.mjs\`, руками не править. Ни на одной карте этого места нет, но без него мир
не сходится. Здесь не выдумка, а список требований: что должно там стоять, чтобы остальное жило.

| Требование | Сколько | Откуда |
| --- | --- | --- |
| Людей | ${n(land.people / 1e6, 1)} млн, это ${n(N.cities, 1)} таких города, как Каскад | кассеты, которые фидеры развозят с «Ворот», минус город |
| Еды в сутки | ${n(N.food)} т на ${n(all / 1e6, 1)} млн человек: на станцию ${n(N.up)}, в Каскад ${n(N.city)}, остальное своим | модель, норма 1,83 кг |
| Полей | ${n(Math.round(N.km2 / 100) * 100)} км², если всё засеять зерном: круг радиусом ${n(N.r)} км, ${n(N.share, 2)} % планеты | урожай 4,18 т с гектара, [Всемирный банк, 2022](https://tradingeconomics.com/world/cereal-yield-kg-per-hectare-wb-data.html) |
| Фермеров | около ${n(N.farmers / 1000)} тысяч, ${n(N.farmers / N.hands * 100)} % рабочих рук | один кормит 164 человека, [США, 2016](https://statista.com/statistics/207339/number-of-persons-fed-per-farmer-in-the-us-since-1940) |
| Рейсов фидеров | ${n(N.flights)} в сутки, туда и обратно | модель |
| Товаров с орбиты | ${n(N.wares / 1000)} тыс. т в сутки | модель |
| Воды для взлёта | ${n(N.water / 1000)} тыс. т в сутки: порты стоят у воды | модель |

## Что из этого следует

- **Поля занимают крошечную часть планеты.** Из иллюминатора фидера видна пустая земля и два зелёных пятна, а не ковёр от моря до моря.
- **Фермеров мало, а горожан много.** ${n(N.cities, 1)} города размером с Каскад. Каскад не столица мира, а один из пяти городов планеты.
- **Половины полей должны стоять далеко друг от друга.** Одна буря не должна накрыть обе. Когда в модели гибнут обе на десять суток, по
  норме едят Каскад, «Ворота» и «Архипелаг» ([большие беды](chronicle-big.md)). Планета небольшая: от одной стороны до другой ${n(Math.round(N.far / 100) * 100)} км.
- **Здесь самая долгая беда мира.** Танкер опоздал, и за две недели всё забыли. После потери половины урожая мир выправляется полтора месяца.

## Что решить

1. Нужны ли эти города миру вообще. Другой выход: развозить с «Ворот» в пять раз меньше кассет, а еду растить на станции: на это ушло бы
   около ${n(N.up * 1000 * 18 / 24 / 1e6, 1)} ГВт из её 22, если есть один салат; на хлеб света уйдёт в разы больше.
2. Если нужны: имена, сколько их, у какого моря, где два пятна полей.
3. Кто из них сердится на «Ворота»: станция живёт на их еде и платит им зарплатой вахтовиков.
`);
console.log(Object.entries(N).map(([k, v]) => `${k} ${v.toFixed(2)}`).join(', '));
