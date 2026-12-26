// What the plan of demo 1.0 asks of the model, place by place. The questions: docs/plans/demo-1.md of branch claude/2026-12-26-demo-1-plan. Run: node docs/world/answers.mjs collect   then   answers.mjs
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { World, read, plain } from './model.mjs';
import { pool } from './jobs.mjs';
const T = 1000, DAYS = 60, here = f => new URL('./' + f, import.meta.url), W = plain(read()), P = id => W.places.find(p => p.id === id), S = Array.from({ length: 12 }, (_, i) => i + 1);
class Seen extends World {
  raid(v, lane) { const was = this.raids || 0, c = v.cargo, g = c?.items.length ? c.items.reduce((a, b) => a.kg > b.kg ? a : b).g : null; if (this.t > 0 && g) { const k = `${lane.from}>${lane.to}:${g}`, r = (this.rec ??= { run: {}, rob: {}, broke: {}, dry: {} }).run[k] ??= [0, 0]; r[0]++; r[1] += c.kg / T; } super.raid(v, lane); if (this.t > 0 && (this.raids || 0) > was) { const k = `${lane.from}>${lane.to}:${g}`; this.rec.rob[k] = (this.rec.rob[k] || 0) + 1; } }
  step() { super.step(); if (this.t > 0 && this.rec) { this.rec.steps = (this.rec.steps || 0) + 1; for (const id of ['gate', 'gorn', 'farm', 'sever', 'ice', 'arch', 'city', 'kupol', 'rudny', 'kordon']) { const p = this.P[id]; for (const g of this.G) if (p.cap[g] && p.needs[g] > 0 && p.stock[g] < p.cap[g] * 0.01) this.rec.dry[id + '.' + g] = (this.rec.dry[id + '.' + g] || 0) + 1; } } }
  stall(v) { const was = v.stalled; super.stall(v); if (this.t > 0 && v.stalled && v.stalled !== was) this.rec.broke[v.f.id] = (this.rec.broke[v.f.id] || 0) + 1; }
}
const live = seed => { const w = new Seen(read(), { seed }).warm(30); w.rec = { run: {}, rob: {}, broke: {}, dry: {} }; w.run(DAYS); const days = {}; for (const id of ['gate', 'city', 'arch', 'kupol', 'rudny', 'gorn', 'sever', 'farm', 'ice', 'kordon']) { const p = w.P[id]; days[id] = {}; for (const g of w.G) if (p.cap[g] && p.needs[g] > 0) { const x = w.day.map(d => d.stock[id][g] / p.needs[g]); days[id][g] = [x.reduce((a, b) => a + b, 0) / x.length, Math.min(...x), (w.rec.dry[id + '.' + g] || 0) / w.rec.steps, p.folk[g] ? w.day.reduce((a, d) => a + d.stock[id][g], 0) / DAYS / p.folk[g] : null]; } }
  return { ...w.rec, days, made: Object.fromEntries(Object.values(w.P).flatMap(p => p.lines.map(l => [`${p.id}.${l.id}`, l.sum / T]))) }; }; // tonnes of the whole run; add() makes a day of them
if (process.send) process.on('message', m => process.send(live(m), () => process.disconnect()));
else if (process.argv[2] === 'collect') { const r = await pool(fileURLToPath(import.meta.url), S), add = k => { const o = {}; for (const x of r) for (const [a, v] of Object.entries(x[k])) o[a] = Array.isArray(v) ? (o[a] ?? v.map(() => 0)).map((q, i) => q + v[i] / 12 / DAYS) : (o[a] || 0) + v / 12 / DAYS; return o; }, days = {}; for (const id of Object.keys(r[0].days)) { days[id] = {}; for (const g of Object.keys(r[0].days[id])) days[id][g] = [0, 1, 2, 3].map(i => r[0].days[id][g][i] === null ? null : i === 1 ? Math.min(...r.map(x => x.days[id][g][i])) : r.reduce((a, x) => a + x.days[id][g][i], 0) / 12); }
  fs.writeFileSync(here('answers.json'), JSON.stringify({ run: add('run'), rob: add('rob'), broke: add('broke'), made: add('made'), days }) + '\n'); console.log('answers.json'); }
else {
  const n = (x, d = 0) => (x < 0 ? '−' : '') + Math.abs(x).toFixed(d).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, ' '), J = JSON.parse(fs.readFileSync(here('answers.json'), 'utf8')), RUN = JSON.parse(fs.readFileSync(here('run.json'), 'utf8')), name = g => W.goods.find(x => x.id === g).name, base = g => W.goods.find(x => x.id === g).base, day = (p, g) => J.days[p][g], few = (p, k, skip = []) => Object.entries(J.days[p]).filter(([g]) => !skip.includes(g)).sort((a, b) => a[1][0] - b[1][0]).slice(0, k).map(([g, x]) => `${name(g)} ${n(x[0], 1)} сут`).join(', ');
  const trips = (ship, a, b) => RUN.trips.filter(x => (!ship || x.ship === ship) && (!a || x.a === a) && (!b || x.b === b)).reduce((s, x) => s + x.per_day, 0), flow = (a, b, g) => RUN.flow.filter(x => (!a || x.a === a) && (!b || x.b === b) && (!g || x.good === g)).reduce((s, x) => s + x.t_day, 0), pair = (a, b) => Object.entries(J.rob).filter(([k]) => { const [x, y] = k.split(':')[0].split('>'); return (x === a && y === b) || (x === b && y === a); }).reduce((s, x) => s + x[1], 0), rob = Object.values(J.rob).reduce((a, b) => a + b, 0), robGood = Object.entries(J.rob).reduce((o, [k, v]) => { const g = k.split(':')[1]; o[g] = (o[g] || 0) + v; return o; }, {});
  const LN = [['gorn', 'fe', '«Печь 1», железо'], ['gorn', 'ti', '«Печь 2», титан'], ['sever', 'press', 'Прессы, детали'], ['sever', 'cells', 'Линия батарей'], ['sever', 'assembly', 'Сборка модулей'], ['sever', 'ammo', 'Заряды'], ['farm', 'grow', 'Теплицы'], ['farm', 'herbs', 'Лекарственные травы']].map(([p, l, t]) => { const L = P(p).lines.find(x => x.id === l), out = Object.entries(L.out).reduce((a, [g, k]) => a + k * base(g), 0), inn = Object.entries(L.in).reduce((a, [g, k]) => a + k * base(g), 0), mass = Object.values(L.out).reduce((a, b) => a + b, 0); return { t, per: (out - inn) / mass, day: J.made[`${p}.${l}`] * (out - inn) / mass, load: J.made[`${p}.${l}`] / (L.t_day * mass) }; }).sort((a, b) => b.per - a.per);
  const where = Object.entries(Object.entries(J.rob).reduce((o, [k, v]) => { const q = k.split(':')[0].split('>').sort().join('>'); o[q] = (o[q] || 0) + v; return o; }, {})).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([q, v]) => { const [a, b] = q.split('>'); return `${P(a).short} — ${P(b).short} ${n(v, 2)}`; }).join('; '), G = 'из летописи игры, 26 часов, ветка геймплея d36fed84';
  fs.writeFileSync(here('answers.md'), `# Ответы модели на вопросы плана demo 1.0

Статус: **v1, 26 декабря 2026, предложение Клода.** Собрано \`answers.mjs\`, руками не править. Вопросы стоят в плане, столбец «Что спросить у модели»
([demo-1.md](https://github.com/another-worlds/cascade/blob/claude/2026-12-26-demo-1-plan/docs/plans/demo-1.md)). Числа за обычные сутки, среднее по двенадцати мирам. Где модель не знает, так и написано.

## Пять концов цепочек

| Вопрос | Ответ | Подробно |
| --- | --- | --- |
| **Порт города.** Чем город живёт и что кончается первым | Деньгами вахтовиков, а не цехами. Короче всех запасы: ${few('city', 4)}. Быстрее всего встаёт не склад, а дорога: пересадка «Ступени» и линия 7 | [районы, лист 8](places/README.md), [деньги](anchors/README.md) |
| **«Ворота».** Что идёт через порт и где очередь | ${n(trips('giant', null, 'gate'), 1)} гиганта в сутки, ${n(flow('out', 'gate', 'cass_in') / 1e6, 2)} млн т кассет, 97 из 100 едут дальше. Очередь стоит у мест гигантов, в среднем больше часа, и у воды: она пуста ${n(day('gate', 'water')[2] * 100)} % времени | [районы, лист 7](places/README.md), [люди порта](places/ports.md) |
| **«Архипелаг».** Что делает каждый остров и что будет, если платформа встанет | «Ледник» режет, «Вода» плавит и наливает, «Порт» кормит. Встала платформа: у «Воды» кубов на двое суток по листу, в модели льда на ${n(day('arch', 'ice')[0] * 24)} ч. Потом танкеры ждут, а у «Ворот» воды ещё на ${n(day('gate', 'water')[0], 1)} сут | [остров до людей](places/island.md) |
| **Место без закона.** Где, что утекает, кому выгодно | 900 км от города, за краем зрения станции. Утекает не груз, а зарплата полей. Терпят, потому что в бурю нужна полоса | [«Слепая»](dark/README.md), [чертёж](dark/sheet-9-strip.svg) |

## Места

| Место и вопрос | Ответ |
| --- | --- |
| **Малый ангар.** Кто приезжает, сколько тока и места стоит игроку | В порт города садятся ${n(trips('feeder', null, 'city'), 1)} фидера и ${n(trips('coaster', null, 'city'), 1)} каботажника в сутки, челноков к «Воротам» 257. Цены места и тока в модели нет. Предлагаю 20 кр в сутки, десятую часть дневной зарплаты [догадка] |
| **«Поперечная».** Сходятся ли 2 880 поездов с грузом станции | Это другой груз. Кассеты идут под гигантами и на дорогу не выходят, а еду и вещи жителям, ${n(P('gate').people * (P('gate').uses.food + P('gate').uses.wares) / 1e6, 1)} тыс. т в сутки, везёт поезд из «Груза». «Поперечной» остаются багаж, кухня и вода челноков: четыре поезда на каждый из 720. С грузом станции её сверять не надо, с пассажирами сходится |
| **Магазин станции.** Какие рейсы наполняют полку и что исчезает первым | Вещи привозит гигант, еду фидер с планеты, модули и сплав лодка с Луны. Первой пустеет еда: запас ${n(day('gate', 'food')[0], 1)} сут, в худший день ${n(day('gate', 'food')[1], 1)}; фидер встаёт в пути раз в ${n(1 / J.broke.feeder, 1)} сут. Вещей на складе больше всего, но в худшем мире и их оставалось на ${n(day('gate', 'wares')[1], 1)} сут |
| **«Архипелаг».** Какой остров держит остальные | «Вода». «Ледник» встанет, она работает на запасе; встанет она, и танкеры уходят пустыми. А кормит всех «Порт»: деталей на ${n(day('arch', 'parts')[0], 1)} сут, и на линии «Купол» — пояс ${n(pair('kupol', 'arch') / rob * 100)} % всех налётов мира |
| **«Рудный-7».** Что меняют 144 человека вместо 14 | Для мира почти ничего: вниз 1,3 т в сутки, один «Вол» в пять дней. Для владельца всё: зарплаты съедают две трети выручки. Живёт город на железе, не на титане: [счёт](places/rudny.md) |
| **Спутники рудника.** Минерал отдельно | Литиевая соль. У «Севера» её запас самый короткий, ${n(day('sever', 'ore_li')[0], 1)} сут, а копают её в одном месте, в лагере |
| Что бросили и почему | Медный забой. Мощность ${n(P('rudny').lines.find(l => l.id === 'cu').t_day)} т в сутки, вывозят ${n(flow('rudny', null, 'ore_cu'), 1)}: у лагеря медь ближе к «Северу». Комбайн там стоит без дела |
| Где сгорел грузовик | На «Рудном спуске» или «Седловине»: там 84 из 90 ограбленных «Волов» (${G}). На спуске отнимают воду, на «Седловине» металл |
| Где порода держится хуже | **Модель не знает:** породы в ней нет. У арта ответ есть, столбы в «Сотах» |
| **Порт «Купола».** На сколько часов хватает запасов у 240 жителей | В модели жителям хватит на недели: посёлок стоит у складов порта, а порту воды на ${n(day('kupol', 'water')[0], 1)} сут. В игре люди пьют почти в восемьдесят раз больше, и полных складов посёлка хватает неполных два часа: 113 минут воды и 115 минут еды |
| **Гараж «Колесо».** Сколько поломок и чего не хватает | В жизни редко: восемь «Волов» ломаются раз в ${n(1 / J.broke.truck)} сут. В игре 220 (${G}), теперь меньше: геймплей поменял правило ночью. На полке модель видит только «детали», без видов |
| **Рудная дорога.** Что едет и кому выгодно остановить | ${n(RUN.trips.filter(x => x.a === 'rudny' && x.b === 'gorn').reduce((a, x) => a + x.per_day, 0))} машин с рудой в сутки, «Обоз» ходит ${n(trips('oboz', 'rudny', 'gorn'))} раз; назад порожняком. Руду красть незачем: тонна стоит как обед. Останавливать выгодно не груз, а рудник: без него встаёт титан всей системы |
| **«Перевал».** Что входит, что выходит, чем управлять | В модели он пуст, поэтому по игре: за 26 часов вошло 3 378 ящиков, вышло 3 425. Вода 40 %, еда 19 %, железная руда 11 %, соль 7 %, титановая руда 6 %. Чем управлять, посчитала [сессия «Вола»](https://github.com/another-worlds/cascade/blob/claude/2026-12-26-ox-signatures/docs/design/pereval/dispatcher.md): в обычный час порядок машин ничего не решает, решает число бригад. Час без одной из двух бригад стоит «Куполу» десятой части запаса |
| **«Ледник».** Сколько воды, на чём держится, кто заметит первым | ${n(J.made['ice.pump'])} т в сутки, держится на одном насосе. Первыми замечают: в игре «Оранжереи», через 15 минут; в модели баки самого «Ледника», на третьи сутки, а теплицы спасают лодки с водой из пояса |
| **«Горн» и «Север».** Куда уходит, что выгодно | Металл: ${n(flow('gorn', 'kupol', 'metal') + flow('gorn', 'gate', 'metal'))} т в «Купол» и дальше на «Ворота», ${n(flow(null, 'sever', 'metal'))} т на «Север». Детали: почти все на пояс, ${n(flow('kupol', 'arch', 'parts'))} т. Что выгодно, в таблице ниже |
| **Место без закона.** Кто едет, с чем, от кого прячется | 46 вахтовых машин за вечер, 1 830 рабочих с зарплатой. Прячется только лодка с добычей Луны, и только от станции: садится из-за планеты, ниже семи километров |

## Что выгодно делать в цехах

Сколько остаётся с тонны готового после сырья, по обычным ценам.

| Работа | С тонны, кр | За сутки цех, кр | Занят, % мощности |
| --- | --- | --- | --- |
${LN.map(l => `| ${l.t} | ${n(l.per)} | ${n(l.day)} | ${n(l.load * 100)} |`).join('\n')}

Дороже всего с тонны травы для лекарств и модули, больше всего денег цеху дают детали. Плавить титан почти бесплатная работа, хотя без неё встаёт верфь «Ворот». Модулей «Север» собирает мало, ${n(J.made['sever.assembly'], 1)} т, потому что берут их только Луна и пояс: «Ворота» делают себе сами, ${n(J.made['gate.modules'])} т в сутки.

## Вещи из очереди геймплея

| Вещь и вопрос | Ответ |
| --- | --- |
| **Верстак.** Какие детали нужны чаще | Виды деталей модель не различает. По тоннам: пояс ${n(flow('kupol', 'arch', 'parts'))}, верфь «Ворот» ${n(flow(null, 'gate', 'parts'))} из города, ремонт на Луне около тонны |
| **Цеха.** Спрос и сырьё | Чаще всего без сырья «Горн»: железной руды нет ${n(day('gorn', 'ore_fe')[2] * 100)} % времени, титановой ${n(day('gorn', 'ore_ti')[2] * 100)} %. «Север» держит соль. Брака в модели нет |
| **Оружие.** Кто нападает и из-за чего | «Ржавые», ${n(rob, 1)} раза в сутки, от пустой кассы. Берут: ${Object.entries(robGood).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([g, v]) => `${name(g)} ${n(v / rob * 100)} %`).join(', ')}. Где: ${where} в сутки |
| **Повреждения.** Что останавливается | Встал забой «Ледника»: насос без льда через 7 ч. Встал насос: в игре теплицы сухие через 15 минут, в модели их спасают лодки с водой из пояса. Захвачен рудник: через 15 ч «Печь 1», через полтора дня «Печь 2». Реактор: сначала батареи, потом прессы и титан ([ток](moon/power.md), [волны](for-game.md)) |
| **Новые машины.** Каких рейсов не хватает | Воды: пятая цистерна убирает две трети сухих часов у теплиц ([ответ игре](for-game.md)). «Обоз» уже возит больше половины руды |
| **Магазин станции.** Что на полке сегодня и почему | Смотреть запас против обычного: ${few('gate', 6, ['cass_in', 'cass_out', 'water'])}. Меньше половины обычного, и полка наполовину пуста, а на ценнике причина из летописи |
| **Цеха.** Кому продать | Детали берёт пояс, металл и сплав «Ворота», батареи «Ворота» и пояс, модули пояс и посёлки, травы уходят лекарствами на «Ворота». Внутри Луны продать почти некому: здесь ${n(W.places.filter(p => p.body === 'moon').reduce((a, p) => a + (p.people || 0), 0))} человек |
| **Квесты.** Сами события | Готовы: [сорок шесть человек в одном мире](places/everyone.md), беды деревьями. Какие из них повторяются, проверено только для одной |
| **Корабли NPC.** Грузы и пассажиры | Гигант 200 тыс. т кассет, танкер 274 тыс. т воды, фидер 1 050 т: вниз вещи, вверх еда и детали; лодка 7 т: вверх металл, детали и еда, обратно порожняком или вода. Люди только в челноках: 14 тысяч вахтовиков с планеты и 18 тысяч из города в сутки |
| **Корабли NPC.** Расписание | «Ворота»: гигант каждые ${n(24 / trips('giant', null, 'gate'), 1)} ч, танкер каждые ${n(24 / trips('tanker', null, 'gate'), 1)} ч, фидер каждые ${n(24 * 60 / Math.max(trips('feeder', null, 'gate'), trips('feeder', 'gate', null)))} мин, лодка каждые ${n(24 * 60 / trips('boat', null, 'gate'))} мин, челнок каждые 2 мин. Город: фидер каждые ${n(24 / Math.max(trips('feeder', null, 'city'), trips('feeder', 'city', null)))} ч, баржа каждые ${n(24 / trips('barge', null, 'city'), 1)} ч, каботажник каждые ${n(24 / trips('coaster', null, 'city'), 1)} ч |

## На что ответа нет

Цена места и тока в ангаре; виды деталей; брак в цехах; порода. «Перевал» в модели пуст: груз Луны ходит напрямую, а в игре через него идут семь ящиков из десяти. Проба показала, что склад посередине в большом мире прибавляет рейсы, а не металл: [счёт](hub.md).
`);
  console.log('answers.md', LN.map(l => `${l.t} ${n(l.per)}`).join('; '));
}
