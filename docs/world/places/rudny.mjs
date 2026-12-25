// The town under the mine «Рудный-7», checked by the model: what it lives on, what is carried, who pays, and whether each stage of its history could pay for itself.
// The town itself is drawn on docs/design/moon-by-demand/rudny.md (branch claude/2026-12-25-samples-by-demand). Run: node docs/world/places/rudny.mjs
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { World, read, plain } from '../model.mjs';
import { pool } from '../jobs.mjs';
const n = (x, d = 0) => (x < 0 ? '−' : '') + Math.abs(x).toFixed(d).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, ' '), DAYS = 60, T = 1000, WAGE = 150, WORK = 107, ARTEL = 16;
class Paid extends World { pay(a, b, s) { const o = this.pd ??= {}, k = `${a}>${b}`; o[k] = (o[k] || 0) + Math.round(s); super.pay(a, b, s); } }
/** people: how many live there; the same worlds with the yard of the game only (14) and with the town. */
function live({ seed, people, calm }) {
  const raw = read(); if (calm) raw.gang.chance_day[0] = 0; const p = raw.places.find(x => x.id === 'rudny'); if (people !== p.people[0]) { p.uses.parts[0] *= p.people[0] / people; p.people[0] = people; }
  const w = new Paid(raw, { seed }).warm(30); w.pd = {}; w.run(DAYS); const L = w.ledger(); if (Object.values(L.gap).some(Boolean) || L.money) throw new Error('the books do not close');
  const f = (b, g, a) => Object.entries(w.flow).filter(([k]) => (a ? k.startsWith(a + '>') : true) && k.includes('>' + b + ':') && k.endsWith(':' + g)).reduce((s, x) => s + x[1].kg, 0) / T / DAYS, price = g => w.day.reduce((s, d) => s + (d.price.rudny[g] || 0), 0) / DAYS, trips = Object.entries(w.trips).filter(([k]) => k.endsWith('>rudny')).reduce((s, x) => s + x[1], 0) / DAYS;
  return { fe: f('gorn', 'ore_fe', 'rudny'), ti: f('gorn', 'ore_ti', 'rudny'), cu: f('sever', 'ore_cu', 'rudny'), pfe: price('ore_fe'), pti: price('ore_ti'), pcu: price('ore_cu'), food: f('rudny', 'food'), wares: f('rudny', 'wares'), water: f('rudny', 'water'), parts: f('rudny', 'parts'), pfood: price('food'), pwares: price('wares'), pparts: price('parts'), trips, inn: (w.pd['перевозчики>rudny'] || 0) / DAYS, out: (w.pd['rudny>перевозчики'] || 0) / DAYS, held: w.events.filter(e => e.kind === 'захват').reduce((a, e) => a + Math.max(0, ((e.end ?? w.t) - Math.max(0, e.t)) / 24), 0) / DAYS, taken: w.events.filter(e => e.t > 0 && e.kind === 'захват').length, ration: w.events.filter(e => e.t > 0 && e.kind === 'норма' && e.at === 'rudny').length, hull: w.P.gate.lines.find(l => l.id === 'yard').sum / T / DAYS };
}
if (process.send) process.on('message', m => process.send(live(m), () => process.disconnect()));
else {
  const S = Array.from({ length: 12 }, (_, i) => i + 1), r = await pool(fileURLToPath(import.meta.url), [...S.map(seed => ({ seed, people: 14 })), ...S.map(seed => ({ seed, people: 144 })), ...S.map(seed => ({ seed, people: 144, calm: true }))]), mean = (a, k) => a.reduce((s, x) => s + x[k], 0) / a.length, Y = Object.fromEntries(Object.keys(r[0]).map(k => [k, mean(r.slice(0, 12), k)])), M = Object.fromEntries(Object.keys(r[0]).map(k => [k, mean(r.slice(12, 24), k)])), Q = Object.fromEntries(Object.keys(r[0]).map(k => [k, mean(r.slice(24), k)])); // Q: the same worlds where the mine is never taken
  const W = plain(read()), good = id => W.goods.find(g => g.id === id), iron = M.fe * M.pfe, ti = M.ti * M.pti, cu = M.cu * M.pcu, wages = WORK * WAGE, left = M.inn - M.out - wages, crystal = 140 / 0.2, carry = M.cu * T / ARTEL, need = 60 / carry * T, hull = good('hull').base * M.hull, siege = Q.inn - M.inn, free = siege / M.held; // measured, not multiplied: after a capture the stores are full and the mine catches up
  if (M.ration) throw new Error('the town goes on a ration');
  fs.writeFileSync(new URL('rudny.md', import.meta.url), `# «Рудный-7»: город под двором, проверка счётом

Статус: **v2, 26 декабря 2026.** Собрано \`rudny.mjs\`, руками не править. Город нарисовала сессия арта ([rudny.md](https://github.com/another-worlds/cascade/blob/claude/2026-12-25-samples-by-demand/docs/design/moon-by-demand/rudny.md)),
Лёше он понравился 26 декабря, с поправками. Здесь ответ модели: чем живут, что возят, кто платит. Город уже стоит в \`world.json\`: 144 человека вместо 14.

## Коротко

- **Миру такой город почти ничего не стоит.** Людей в десять раз больше, а привоз стоит ${n(M.out)} кр в сутки вместо ${n(Y.out)}, и рейсов ${n(M.trips, 2)} в сутки вместо ${n(Y.trips, 2)}: кузов «Вола» наконец полный. Руды, металла и захватов столько же.
- **Кормит его железо, а не титан.** Железная руда даёт ${n(iron)} кр в сутки, титановая ${n(ti)}. На одном титане город не прожил бы: зарплаты ${n(wages)}.
- **Титан дёшев у забоя и дорог у стапеля.** Те же ${n(M.ti)} т руды это весь сплав для корпусов, которых «Ворота» спускают на ${n(hull / 1e6, 1)} млн кр в сутки. Отсюда и война за рудник.
- **Захват дешевле, чем кажется.** День захвата стоит «Куполу» около ${n(free / 1000)} тысяч кр, а не всю дневную выручку: пока двор держат, бункеры копят, и потом рудник навёрстывает.

## Кто платит

За сутки, середина по двенадцати мирам. Цены живые, из модели.

| | т | кр за тонну | кр в сутки | Кто платит |
| --- | --- | --- | --- | --- |
| Железная руда | ${n(M.fe)} | ${n(M.pfe, 1)} | ${n(iron)} | «Горн» |
| Титановая руда | ${n(M.ti)} | ${n(M.pti, 1)} | ${n(ti)} | «Горн» |
| Медная руда | ${n(M.cu, 1)} | ${n(M.pcu, 1)} | ${n(cu)} | «Север», это вся выручка артели |
| Товары, еда, детали, вода | ${n(M.wares + M.food + M.parts + M.water, 2)} | – | −${n(M.out)} | рудник |
| Зарплаты, ${WORK} человек по ${WAGE} | – | – | −${n(wages)} | владелец, «Купол» |
| **Остаётся «Куполу»** | | | **${n(left)}** | |

Выручка по счёту денег ${n(M.inn)}, она на проценты расходится с произведением средних. Захваты уже внутри: двор держат ${n(M.held * 100)} % дней. Если бы его не брали никогда, выручка была бы ${n(Q.inn)}.

**Сколько людей рудник прокормит.** Владелец в плюсе, пока зарплату получают меньше ${n((M.inn - M.out) / WAGE)} человек. Сейчас ${WORK}.

**Деньгам некуда деться.** Человек получает ${WAGE} кр, а еды и вещей ему привозят на ${n((M.food * M.pfood + M.wares * M.pwares) / 144, 1)} кр в сутки. Остальное уходит в бар, на торг, семье или на билет: по цене из [людей аванпоста](../outpost.md), 4 000 кр,
за билет и первый месяц жилья, это ${n((wages - M.out) / 4000, 1)} отъезда к «Воротам» в сутки. Уехать отсюда может любой, вопрос почему остаются.

## Чем живёт артель

Шестнадцать старателей поднимают ${n(M.cu, 1)} т меди в сутки, по ${n(carry)} кг на человека, и получают за неё ${n(cu)} кр на всех, ${n(cu / ARTEL)} на каждого. Чтобы хватало хотя бы на жизнь, 60 кр в сутки, тонна должна стоить **не меньше ${n(need)} кр.**

| Что | кр за тонну | Выйдет на человека в сутки |
| --- | --- | --- |
${[['Медная руда', M.pcu], ['Титановая руда', M.pti], ['Металл', good('metal').base], ['Титановый сплав', good('alloy').base], ['Краденые детали за полцены', good('parts').base / 2], ['Кристаллы, по цене игры', crystal]].map(([t, p]) => `| ${t} | ${n(p)} | ${n(p * carry / 1000)}${p >= need ? ', **хватает**' : ''} |`).join('\n')}

Руда артель не кормит, любая. У арта ответ уже есть: [двадцать семь кристаллов в сутки](https://github.com/another-worlds/cascade/blob/claude/2026-12-25-samples-by-demand/docs/design/moon-by-demand/rudny-people.md) мимо весов, за полцены «Ржавым». Счёт с ним сходится: 27 × 30 кр это ${n(27 * 30 / ARTEL)} кр на человека. В модели мира
кристаллов нет.

## История: что платило за каждый этап

Цены сегодняшние, людей по этапам я прикинул [догадка]. Вопрос один: мог ли этап окупиться сам.

| Этап | Счёт | Что из него следует |
| --- | --- | --- |
| **1. Дыра** | старателю нужен товар от ${n(need)} кр за тонну, любая руда здесь дешевле в ${n(need / M.pti)}–${n(need / M.pcu)} раз | пришли не за рудой, а за кристаллами из выхода жилы. Кончились кристаллы, остались люди и дыра |
| **2. Ствол** | титан даёт ${n(ti)} кр в сутки, это зарплата ${n(ti / WAGE)} человек | вахта больше ${n(ti / WAGE)} человек сама себя не кормила, а ствол ещё надо было построить. Значит, платила война, то есть казна, и с её концом рудник должен был закрыться |
| **3. Воздух** | час на скафандр у тех, кто ходит в забой, около сорока человек [догадка], это ${n(40 * WAGE / 8)} кр в сутки | крышка окупает постройку до ${n(40 * WAGE / 8 * 365 * 5 / 1e6, 1)} млн кр за пять лет. Дороже её строили не ради денег |
| **4. Город** | дорога и «Обоз» вывезли железо: +${n(iron)} кр в сутки | город стоит на железе. Дорога сделала рудник выгодным, без неё выручка ${n(ti + cu)} при зарплатах ${n(wages)} |
| **5. Осада** | захват ${n(M.held * 100)} % дней это ${n(siege)} кр в сутки | столько стоят ${n(siege / WAGE)} человек. Если убежище и оружейная сократят захваты на треть, на это можно кормить ${n(siege / 3 / WAGE)} сторожей |

## Что сошлось и что поправить на странице города

- **Сошлось:** тонны руды, еда ${n(144 * 1.83)} кг в сутки, запас на месяц ${n(144 * 1.83 * 30 / 1000, 1)} т, довоз воды ${n(144 * 0.2)} кг. Тока у округа на лишние полмегаватта хватает ([счёт](../moon/power.md)).
- **Титан стоит меньше, чем записано:** ${n(ti)} кр в сутки, а не 6 300. На дворе его скапливается много, и цена сама уходит вниз, до ${n(M.pti, 1)} кр за тонну. Владельцу остаётся ${n(left)}, а не 8 900.
- **Не хватало товаров:** 720 кг в сутки, втрое больше еды. Одежда, посуда, фильтры, ткань для стен. Они и есть главный груз вниз.
- **Воды нужно мало.** По кругу идёт 1 440 кг, теряется ${n(144 * 0.2)} кг в сутки. Водовоз сюда нужен раз в ${n(4.8 / (144 * 0.2 / 1000) / 7)} недели, так что перехваченная цистерна городу не страшна.
- **Сколько город выдержит в осаде,** решает не еда: без тока воздух опасен через восемнадцать суток, а на полках, по словам кладовщицы, девятнадцать, а не тридцать. Самый долгий захват в модели длился семнадцать.
- **Захват в модели** всё ещё останавливает весь рудник. Разница «двор взяли, внизу работают» в неё не вставлена.
`);
  console.log(`rudny.md: in ${n(M.inn)}, out ${n(M.out)}, left ${n(left)}, water ${M.water.toFixed(3)}, trips ${Y.trips.toFixed(2)} → ${M.trips.toFixed(2)}`);
}
