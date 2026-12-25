// The lawless place on the planet: three variants counted from the leaks of the legal chains, and the chosen one run in the model.
// A second buyer for what the raiders take: a boat with its transponder off carries the loot past the settlement. Run: node dark.mjs
import fs from 'node:fs';
import { fork } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { World, plain } from '../model.mjs';

const here = p => fileURLToPath(new URL(p, import.meta.url)), raw = JSON.parse(fs.readFileSync(here('../world.json'), 'utf8')), D = plain(JSON.parse(fs.readFileSync(here('dark.json'), 'utf8'))), T = 1000;
const n = (x, d = 0) => { const s = Math.abs(x).toFixed(d).replace('.', ','), [a, b] = s.split(','); return (x < 0 ? '−' : '') + a.replace(/\B(?=(\d{3})+$)/g, ' ') + (b ? ',' + b : ''); };
const burn = (full, back) => { const ve = plain(raw).rules.ve_km_s, b = D.boat; const up = (b.dry_t + back) * (Math.exp(D.dv_up / ve) - 1); return (b.dry_t + full + up) * (Math.exp(D.dv_down / ve) - 1) + up; }; // the water for the way back is carried down

export class Dark extends World {
  constructor(r, opt) { super(r, opt); this.pad = opt.pad; this.sold = {}; this.earn = 0; this.runs = 0; this.took = {}; this.money['площадка'] = 0; }
  warm(days) { super.warm(days); this.sold = {}; this.earn = this.runs = 0; return this; }
  /** Once a day the boat takes the dearest loot to the planet, when that beats the half price of the settlement. */
  fence(G) {
    if (this.pad) for (this.quota = Math.min(3, (this.quota || 0) + D.boat.trips_day); this.quota >= 1; this.quota--) {
      const s = this.P[G.fence], land = this.P.land, water = Math.round(burn(D.boat.cap_t, 0) * T), fuel = water / T * s.price.water;
      const best = this.G.filter(g => land.price[g] && this.loot[g] > 0).map(g => { const kg = Math.min(this.loot[g], D.boat.cap_t * T, Math.max(0, land.cap[g] - land.stock[g])); return { g, kg, far: kg / T * land.price[g] * (1 - D.keep) - fuel, near: kg / T * s.price[g] * G.half }; }).filter(x => x.kg > 0 && x.far > x.near).sort((a, b) => (b.far - b.near) - (a.far - a.near))[0];
      if (!best || s.stock.water < water * 2) break;
      const { g, kg } = best, sum = kg / T * land.price[g], cut = sum * D.keep;
      this.loot[g] -= kg; land.stock[g] += kg; s.stock.water -= water; this.led.burnt.water += water;
      this.pay('land', '«Ржавые»', sum - cut); this.pay('land', 'площадка', cut); this.pay('«Ржавые»', s.id, fuel);
      this.sold[g] = (this.sold[g] || 0) + kg; this.earn += cut; this.runs++;
    }
    super.fence(G);
  }
}
const DAYS = 45, WARM = 40, count = w => ({ raids: w.raids, robbed: (w.robbed || 0) / T, caught: w.events.filter(e => e.kind === 'захват' && e.t > 0).length, alloy: w.P.gorn.lines.find(l => l.id === 'ti').sum / T, purse: w.money['«Ржавые»'], dear: w.day.reduce((a, d) => a + d.price.kupol.parts, 0) / w.day.length, trips: w.ships.filter(v => v.f.id === 'boat').reduce((a, v) => a + v.trips, 0), belt: Object.entries(w.trips).filter(([k]) => /^boat:(arch>kupol|kupol>arch)$/.test(k)).reduce((a, x) => a + x[1], 0), hits: w.events.filter(e => e.kind === 'налёт' && e.t > 0 && /^boat/.test(e.ship || '')).length, runs: w.runs, sold: Object.values(w.sold).reduce((a, b) => a + b, 0) / T, earn: w.earn, gap: Math.max(...Object.values(w.ledger().gap).map(Math.abs)), money: Math.abs(w.ledger().money) });
if (process.send) process.on('message', m => process.send(m.seeds.map(seed => count(new Dark(raw, { seed, pad: m.pad }).warm(WARM).run(DAYS))), () => process.disconnect()));
else {
  const job = m => new Promise((ok, no) => { const c = fork(fileURLToPath(import.meta.url)); c.on('message', ok); c.on('error', no); c.on('exit', e => e && no(new Error('exit ' + e))); c.send(m); });
  const all = await Promise.all([false, true].map(async pad => (await Promise.all([0, 1, 2, 3, 4, 5].map(k => Array.from({ length: 6 }, (_, i) => k * 6 + i + 1)).map(seeds => job({ seeds, pad })))).flat()));
  const mean = (r, k) => r.reduce((a, x) => a + x[k], 0) / r.length, [a, b] = all;
  const up = k => b.filter((x, i) => x[k] > a[i][k]).length, down = k => b.filter((x, i) => x[k] < a[i][k]).length;
  if (all.flat().some(x => x.gap || x.money)) throw new Error('the books do not close');
  for (const k of Object.keys(a[0])) console.log(k.padEnd(8), mean(a, k).toFixed(2).padStart(12), mean(b, k).toFixed(2).padStart(12), '  worlds up/down', up(k), down(k));
  // ---- what leaks, a day
  const W = plain(raw), good = Object.fromEntries(W.goods.map(g => [g.id, g])), R = D.planet_km, run = JSON.parse(fs.readFileSync(here('../run.json'), 'utf8')), feed = W.fleets.find(f => f.id === 'feeder'), works = W.places.find(p => p.id === 'city').lines.find(l => l.id === 'works');
  const people = W.places.reduce((s, p) => s + p.people, 0), farmers = Math.round(people / D.feeds / 2 / 100) * 100, arc = d => d / R * 180 / Math.PI, rad = Math.PI / 180;
  const see = Math.acos(R / (R + D.station_km)) * R, roof = R * (1 / Math.cos((D.km_from_city - see) / R) - 1), idle = works.t_day - run.lines.find(l => l.at === 'city' && l.line === 'works').t_day;
  const Q = W.places.find(p => p.id === 'quarry').people, spend = k => k * D.wage_cr * D.leisure * (1 - D.goods_part);
  const L = { field: spend(farmers), scrap: feed.n / D.feeder_life_y / 365 * feed.dry_t * D.scrap_part * good.parts.base, shift: idle * D.shift_share * good.parts.base * D.keep, loot: mean(b, 'earn') / DAYS, quarry: spend(Q) }, folk = x => Math.round(x / D.living_cr);
  const fuel = burn(D.boat.cap_t, 0) * good.water.base, dues = W.rules.dues, risk = mean(a, 'hits') / mean(a, 'belt'), V = { see, roof, idle, fuel, water: burn(D.boat.cap_t, 0), risk, farmers, arc: arc(D.km_from_city), days: DAYS / mean(b, 'runs') };
  console.log(V, L);
  const pc = k => { const d = mean(b, k) / mean(a, k) - 1; return (d < 0 ? '−' : '+') + n(Math.abs(d) * 100) + ' %'; }, crime = L.scrap + L.shift + L.loot, all3 = L.field + crime;
  fs.writeFileSync(here('README.md'), `# Место без закона на планете: рабочее имя «${D.name}»

Статус: **v1, 25 декабря 2026, предложение Клода.** Собрано \`dark.mjs\` из [dark.json](dark.json), руками не править. Лёша, 25 декабря, 22:20: «давай
еще включим одну беззаконную локацию на самой планете». Это не «Ржавая»: та на Луне. Здесь место и роль, посчитанные от модели. Историй нет.

![Кто что видит](sheet-6-slepaya.svg)

## Мой выбор: запасная полоса у южных полей

- **Почему там можно.** «Ворота» стоят над городом на ${n(D.station_km)} км и видят землю только на ${n(see)} км вокруг. Полоса стоит в ${n(D.km_from_city)}. Всё, что идёт
  там ниже ${n(roof)} км, для станции не существует. Отсюда имя: диспетчер зовёт этот край слепым.
- **Почему она вообще есть.** Порт на берегу закрывает буря, и фидерам нужна вторая площадка. По бумагам полоса законная и пустая (догадка: в
  модели буря бьёт по полям, а порт не закрывает).
- **Кто её кормит.** Не бандиты. Из-за края карты приезжают рабочие южных полей, их ${n(farmers)}, с зарплатой. Если они оставляют здесь ${n(D.leisure * 100)} % её, полоса держит около ${n(folk(L.field))}
  человек. Всё незаконное вместе кормит ${n(folk(crime))}.
- **Кому выгодно, что её не закрывают.** Полям: другого места на случай бури у них нет, и людям есть куда поехать. Мехзаводам города: их
  ночная смена продаёт здесь. Мадам Зейн: второй покупатель.
- **На чём держится.** На том, что у планеты один глаз. Один спутник над полями, и места без закона нет. Повесить его должна сама планета, а
  она после бед и так в долгу.

## Что утекает из законных цепочек

| Откуда | Что утекает | Кредитов в сутки остаётся на полосе | Кормит людей |
| --- | --- | --- | --- |
| Южные поля, ${n(farmers)} рабочих | ${n(D.leisure * 100)} % зарплаты: еда, койка, врач без записи, игра, долг | ${n(L.field)} | ${n(folk(L.field))} |
| Мехзаводы города, ${n(idle)} т в сутки пустых мощностей | ${n(D.shift_share * 100)} % этих часов: ${n(idle * D.shift_share, 1)} т деталей без бумаги | ${n(L.shift)} | ${n(folk(L.shift))} |
| Фидеры, ${n(feed.n)} штук, служат ${n(D.feeder_life_y)} лет | старые корпуса на детали, ${n(feed.n / D.feeder_life_y, 1)} в год | ${n(L.scrap)} | ${n(folk(L.scrap))} |
| Дороги Луны | добыча «Ржавых», лодка раз в ${n(V.days, 1)} суток, ${n(mean(b, 'sold') / mean(b, 'runs'), 1)} т | ${n(L.loot)} | ${n(folk(L.loot))} |

Одного процента зарплаты полей хватает на ${n(folk(L.field / D.leisure / 100))} человек. Доля догадка, а вывод держится и при одном проценте: **беззаконное место живёт на деньги
честных соседей.** Поэтому оно стоит у полей, а не в пустыне.

## Почему не два других места

| | «${D.name}», полоса у полей | Старый причал в расколе | Кладбище фидеров на берегу |
| --- | --- | --- | --- |
| Где | ${n(D.km_from_city)} км от города | между рудником города и городом | у порта полей |
| Видит ли станция | нет | да, прямо под ней | зависит от места |
| Кто рядом | ${n(farmers)} рабочих | ${n(Q)} рудокопов | никого |
| Сколько людей кормит | ${n(folk(all3))} | ${n(folk(L.quarry))} | ${n(folk(L.scrap))} |
| Что украсть | детали, добыча Луны | руда по ${n(good.ore.base)} кр за тонну: целая баржа стоит ${n(good.ore.base * 5000)} кр, меньше двух лодок с модулями | детали |
| Почему не закрыли | нужна в бурю | незачем терпеть: город рядом | незачем закрывать |
| Что плохо | до города далеко, туда надо лететь | серое место, а не беззаконное | красиво и пусто |

Кладбище не пропадает: старые фидеры стоят на краю «Слепой», там их и разбирают.

## Лодка без позывного: цена и выгода

- **Сбор обходить незачем.** С полной лодки товаров он ${n(good.wares.base * D.boat.cap_t * dues)} кр, с модулей ${n(good.modules.base * D.boat.cap_t * dues)}. Вода на круг «Луна, полоса, Луна» стоит ${n(fuel)} кр (${n(V.water, 1)} т).
- **От налётчиков прячутся только на линии пояса:** там грабят одну лодку из ${n(1 / risk)}, на остальных линиях ни одной.
- **Молчать дорого.** Без позывного не пустят в порт «Ворот». Остаётся «Купол» за полцены или полоса, где сверху берут ${n(D.keep * 100)} %.
- **Значит, молчит только тот, у кого на груз нет бумаги.** Поэтому молчание само по себе улика, и диспетчер прав, когда не верит.
- **Дешёвое не возят.** Руда и металл стоят меньше воды, которую сожжёт лодка: краденая руда остаётся в «Куполе».
- **Потолок ${n(roof)} км.** Поднялся выше, и станция видит борт. Заходят из-за планеты, низко, и садятся без света.

## Что это меняет в мире

Те же 36 миров по ${DAYS} суток, с полосой и без неё.

| | Без полосы | С полосой | Разница | В скольких мирах больше, меньше |
| --- | --- | --- | --- | --- |
${[['Налётов', 'raids', 0], ['Отнято, т', 'robbed', 0], ['Захватов рудника', 'caught', 1], ['Сплава, т', 'alloy', 0], ['Цена деталей в «Куполе», кр', 'dear', 0]].map(([t, k, d]) => `| ${t} | ${n(mean(a, k), d)} | ${n(mean(b, k), d)} | ${pc(k)} | ${up(k)}, ${down(k)} |`).join('\n')}

**Мир не замечает лодку с краденым.** Разницы в таблице это случай: в трёх прогонах, по тридцать шесть миров, одни и те же строки уходили то вверх, то
вниз. Остального, то есть зарплаты рабочих, ночной смены и старых корпусов, в модели нет: они посчитаны на бумаге, и чего стоит миру вся
полоса, пока не известно.

## Что приходит, уходит, кто там

- **Приходит:** за вечер около ${n(Math.round(farmers * D.wage_cr * D.leisure / D.visit_cr / 100) * 100)} рабочих, каждый из ${n(farmers)} раз в ${n(D.visit_cr / D.wage_cr / D.leisure)} дней. Это ${n(farmers * D.wage_cr * D.leisure / D.visit_cr / D.bus)} вахтовых машин в одну сторону:
  колонна с полей и есть главный вид места. Ещё каботажник с деталями ночной смены; лодка с Луны раз в ${n(V.days, 1)} суток. За
  вечер игры её, скорее всего, не увидят, и подгонять под игрока не надо.
- **Уходит:** детали на поля, люди без бумаг, долги.
- **Кто живёт:** около ${n(Math.round(folk(all3) / 100) * 100)} человек. Двое из трёх держат кухни, койки и лавки, остальные чинят, лечат, возят и сторожат (догадка).
- **Что меняется само за час игры:** вечер и пересмена, каждые два часа.
- **Что бывает редко:** буря у порта. Тогда на полосу садятся законные фидеры, и всё незаконное на это время прячут. В модели буря над полями бывает
  раз в 110 суток, то есть почти никогда за время демо.
- **Подробность:** Чертёж территории, пути семи человек и восемнадцать меток на [листе 9](sheet-9-strip.svg); людей по именам нет.

## Что решить Лёше

1. Подходит ли роль: город соседей без закона, а не база бандитов.
2. Имя. «Слепая» рабочее.
3. Южные поля мы не показываем (решение от 26 декабря): рабочие приезжают на полосу из-за края карты. Полоса стоит в ${n(D.km_from_city)} км от города.
`);
  const { sheet } = await import('./sheet.mjs'); sheet(D, V, L, { good, folk });
}
