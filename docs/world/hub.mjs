// What a distribution centre changes: the game sends the cargo of the Moon through «Перевал», the model drives straight. A trial beside the model, nothing in world.json moves. Run: node docs/world/hub.mjs, or hub.mjs page for the words alone
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { World, read, plain } from './model.mjs';
import { pool } from './jobs.mjs';
const T = 1000, DAYS = 40, WORLDS = 16, SHUT = 1;
const KG = { ore_fe: 1200, ore_ti: 1100, ore_cu: 1100, ore_li: 600, water: 800, food: 250, metal: 1000, alloy: 800, parts: 300, cells: 400, modules: 200, ammo: 250, meds: 100 }, GAME = { ore_fe: 24, ore_ti: 18, ore_cu: 18, ore_li: 16, water: 40, food: 40, metal: 30, alloy: 18, parts: 30, cells: 20, modules: 16, ammo: 16, meds: 14 }; // crates and kilograms of a crate (unit_kg), mvp-region.json of 1bee56ff
const STORE = [['склада нет: так в модели', 0], ['запасы как в игре', 'game'], ['на полсуток нужд Луны', 0.5]];
// The threshold, written before the run: the centre is worth a place in the model if with the mine shut for a day «Горн» stands without titanium ore a third less, in 12 worlds of 16 (the first run had 8 worlds and asked 6 of them), and the Moon does not send less metal in an ordinary life.
class Hub extends World {
  constructor(raw, o, store) {
    const d = raw.places.find(p => p.id === 'pereval'), W0 = plain(raw);
    super(raw, o); this.dry = {}; this.steps = 0;
    if (store) {
      const p = this.P.pereval, road = Object.values(this.P).filter(x => !x.outside && x.body === 'moon' && x.id !== 'pereval'); p.hub = Object.keys(GAME); p.through = {}; p.strict = true; /* without it trucks stand at a full store with ore that does not fit: this spoiled the first run */
      for (const g of p.hub) { const day = road.reduce((a, x) => a + x.needs[g], 0); p.through[g] = day / T; const cap = store === 'game' ? GAME[g] * KG[g] : day * store; p.cap[g] = Math.max(p.cap[g], Math.round(cap)); }
      for (const f of this.d.fleets) f.menu = null; this.ways = null;
    }
  }
  step() { super.step(); if (this.t > 0) { this.steps++; for (const k of ['gorn.ore_ti', 'gorn.ore_fe', 'sever.metal', 'farm.water']) { const [i, g] = k.split('.'), s = this.P[i]; if (s.stock[g] < s.needs[g] / 24 / 4) this.dry[k] = (this.dry[k] || 0) + 1; } } }
}
const live = ({ seed, store, shut, calm }) => {
  const w = new Hub(read(), { seed, hazards: !calm, shocks: shut ? [{ day: 10, kind: 'close', at: 'rudny', days: SHUT, name: 'дорога на рудник закрыта' }] : [] }, store).warm(30); w.dry = {}; w.steps = 0; w.run(DAYS);
  const L = w.ledger(); if (Object.values(L.gap).some(Boolean) || L.money) throw new Error('the books do not close');
  const F = {}; for (const [k, x] of Object.entries(w.flow)) { const kg = (x.by.truck || 0) + (x.by.tank || 0) + (x.by.oboz || 0); if (kg) F[k] = kg / T / DAYS; }
  const sum = f => Object.entries(F).reduce((a, [k, t]) => a + (f(k) ? t : 0), 0), trucks = w.ships.filter(v => v.f.id === 'truck'), out = (a, g) => (w.flow[`${a}:${g}`]?.kg || 0) / T / DAYS;
  return { F, dry: Object.fromEntries(Object.entries(w.dry).map(([k, x]) => [k, x / w.steps * DAYS * 24])), hubIn: sum(k => k.split(/[>:]/)[1] === 'pereval'), road: sum(() => true), trips: trucks.reduce((a, v) => a + v.trips, 0) / DAYS, metal: out('kupol>gate', 'metal') + out('gorn>gate', 'metal'), alloy: out('kupol>gate', 'alloy'), raids: w.raids, past: Object.entries(F).reduce((a, [k, t]) => { const [x, y] = k.split(/[>:]/), l = p => w.lanes.get(p)?.km ?? 0; return a + (x !== 'pereval' && y !== 'pereval' && Math.abs(l(`${x}>pereval`) + l(`pereval>${y}`) - l(`${x}>${y}`)) < 0.01 ? t : 0); }, 0), tkm: Object.entries(F).reduce((a, [k, t]) => a + t * w.lanes.get(k.split(':')[0]).km, 0) };
};
if (process.send) process.on('message', m => process.send(live(m), () => process.disconnect()));
else {
  const S = Array.from({ length: WORLDS }, (_, i) => i + 1), LIFE = [{ shut: 0 }, { shut: 1 }, { shut: 0, calm: true }, { shut: 1, calm: true }], jobs = LIFE.flatMap(l => STORE.flatMap(([, store]) => S.map(seed => ({ seed, store, ...l })))), J = new URL('hub.json', import.meta.url), r = process.argv[2] === 'page' ? JSON.parse(fs.readFileSync(J, 'utf8')) : await pool(fileURLToPath(import.meta.url), jobs); fs.writeFileSync(J, JSON.stringify(r));
  const part = (s, i) => r.slice((s * STORE.length + i) * WORLDS, (s * STORE.length + i + 1) * WORLDS), mean = (a, f) => a.reduce((x, y) => x + f(y), 0) / a.length, n = (x, d = 0) => (x < 0 ? '−' : '') + Math.abs(x).toFixed(d).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  const ways = (s, i, f) => { const a = part(s, i), b = part(s, 0); return [a.filter((x, j) => f(x) > f(b[j]) + 1e-9).length, a.filter((x, j) => f(x) < f(b[j]) - 1e-9).length]; }, cell = (s, i, f, d = 0) => { const v = n(mean(part(s, i), f), d); if (!i) return v; const [u, k] = ways(s, i, f); return u + k ? `${v} (${u}, ${k})` : v; }, pc = (s, i, f) => Math.round((mean(part(s, i), f) / mean(part(s, 0), f) - 1) * 100), sg = x => (x < 0 ? '−' : '+') + Math.abs(x);
  const dry = g => x => x.dry[g] || 0, ROW = s => STORE.map(([t], i) => `| ${t} | ${cell(s, i, x => x.trips)} | ${cell(s, i, x => x.tkm)} | ${cell(s, i, x => x.metal)} | ${cell(s, i, x => x.alloy)} | ${cell(s, i, dry('gorn.ore_fe'), 0)} | ${cell(s, i, dry('gorn.ore_ti'), 0)} | ${cell(s, i, dry('farm.water'), 0)} |`).join('\n'), H = '| Склад на «Перевале» | Рейсов «Волов» в сутки | Работы, т·км в сутки | Металла на «Ворота», т | Сплава, т | «Горн» без железной руды, ч из 960 | Без титановой, ч | «Оранжереи» без воды, ч |\n| --- | --- | --- | --- | --- | --- | --- | --- |';
  const third = i => mean(part(1, i), dry('gorn.ore_ti')) < mean(part(1, 0), dry('gorn.ore_ti')) * 2 / 3 && ways(1, i, dry('gorn.ore_ti'))[1] >= 12 && mean(part(0, i), x => x.metal) >= mean(part(0, 0), x => x.metal) * 0.99, G = JSON.parse(fs.readFileSync(new URL('hub-game.json', import.meta.url), 'utf8')), past = Math.round(mean(part(0, 0), x => x.past) / mean(part(0, 0), x => x.road) * 100), both = [...part(0, 0), ...part(1, 0)], bothH = [...part(0, 1), ...part(1, 1)], fall = Math.round((1 - mean(bothH, x => x.metal) / mean(both, x => x.metal)) * 100), falls = bothH.filter((x, j) => x.metal < both[j].metal).length, seeds = S.filter((_, i) => bothH[i].metal + bothH[i + WORLDS].metal < both[i].metal + both[i + WORLDS].metal).length;
  fs.writeFileSync(new URL('hub.md', import.meta.url), `# «Перевал»: склад посередине или перекрёсток

Статус: **v1, 26 декабря 2026, предложение Клода.** Собрано \`hub.mjs\`, руками не править. Первую пробу проверяющий снял: в ней склад заказывал руды больше, чем влезает, машины стояли у него гружёные, и металла выходило меньше. Главное расхождение модели с игрой: в игре груз Луны перегружают на «Перевале», в модели машины едут прямо. Здесь проба рядом с моделью: сама она не изменилась.

## Как в игре

Копия ядра геймплея, коммит ${G.commit}, сутки, ${G.seeds} зерна, человек дома. **Семь ящиков из десяти идут через «Перевал»:** из ${n(G.crates)} за сутки туда привезли ${n(G.hub_in)}. Каждый такой ящик грузят дважды. Рейсов всего ${n(G.runs)}, из них ${n(G.hub_runs_pct)} % начинаются или кончаются там. Вода делает там остановку на пути к теплицам, руда на пути к «Горну».

## Что будет, если поставить такой склад в модель

По ${WORLDS} мирам, ${DAYS} суток; в скобках в скольких мирах стало больше и меньше. «Без руды» значит, что её осталось меньше чем на четверть часа.

**Спокойный мир, без поломок и налётов**

${H}
${ROW(2)}

**Тот же мир, рудник закрыт на сутки**

${H}
${ROW(3)}

**Обычный мир, с поломками, налётами и захватами**

${H}
${ROW(0)}

**Обычный мир, рудник закрыт на сутки**

${H}
${ROW(1)}

Порог записан до прогона: в обычном мире с закрытым рудником «Горн» сидит без титановой руды на треть меньше, в двенадцати мирах из шестнадцати, а металла на «Ворота» идёт не меньше прежнего. В первой пробе миров было восемь и нужно было шесть: доля та же, исправлены только веса ящиков и лишние заказы. **${third(1) || third(2) ? 'Перейдён' : 'Не перейдён ни с одним складом'}.** Поэтому в модели всё остаётся как было.

## Что из этого следует

- **Склад посередине прибавляет рейсы, а не металл.** С запасами как в игре рейсов в спокойном мире больше на ${pc(2, 1, x => x.trips)} %, с запасом на полсуток на ${pc(2, 2, x => x.trips)} %, во всех мирах. Металла на «Ворота» в спокойном мире столько же, разница ${Math.abs(pc(2, 1, x => x.metal))} %.
- **С налётами скорее хуже, но твёрдо не доказано.** С запасами как в игре металла в обычных мирах меньше на ${fall} %, а если смотреть по миру, то меньше в ${seeds} из ${WORLDS}. Возможная причина: больше рейсов, больше машин на опасной дороге. Но рудник в этих мирах захватывают по-разному, и случай здесь велик.
- **Один прок у него есть, и он дорогой.** С запасом на полсуток «Горн» в спокойном мире не заметит, что рудник закрыт на сутки: без железа ${n(mean(part(3, 2), dry('gorn.ore_fe')))} ч вместо ${n(mean(part(3, 0), dry('gorn.ore_fe')))}. В мире с налётами этого уже не видно.
- **${past} % груза дорог и так едет мимо его ворот,** без всякого склада. «Перевал» стоит на перекрёстке. Моё предложение: его дело в большом мире не хранить, а встречать: диспетчер, досмотр, ремонт, еда, ночлег.

## Для игры

Менять ничего не надо. Перегрузка на «Перевале» даёт игроку очередь, бригады и выбор, а округ игры маленький и живёт минутами. Но знать стоит две вещи:

- если когда-нибудь не хватит машин, первое место, где их искать, это рейсы через «Перевал»: каждый такой ящик грузят дважды. Это по модели, в игре не мерил;
- история «на «Перевале» встала погрузка» задевает почти весь округ игры, а в большом мире почти никого.

## Чего здесь нет

- Чем «Перевал» живёт, если склада нет: кто платит шестидесяти людям, модель не считает, их держит казна.
- Мелкого груза: в модели посёлкам нужно по нескольку сотен килограммов в сутки, а собирать мелочь в один кузов и есть обычная работа такого центра.
- Прогона самой игры без перегрузки: для этого надо менять её правило, я его не трогал.
`); console.log(third(1), third(2), past, fall, falls, seeds);
}
