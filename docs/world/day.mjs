// One day of the outpost as a player would live it: what an ordinary day holds, hour by hour.
// It also counts what of the world can go twelve times faster when a day of the demo lasts two hours (Alex, 25 December).
// Facts only: who left, who came, what lies in store, who decided what. Run: node docs/world/day.mjs [seed] [day]
import fs from 'node:fs';
import { Outpost } from './outpost.mjs';
import { read } from './model.mjs';
const here = p => new URL(p, import.meta.url), seed = +(process.argv[2] || 23), T = 1000, PLACE = 'rudny';
const n = (x, d = 0) => x.toFixed(d).replace('.', ','), clock = t => { const h = ((t % 24) + 24) % 24; return `${String(Math.floor(h)).padStart(2, '0')}:${String(Math.round(h % 1 * 60)).padStart(2, '0')}`; };
class Day extends Outpost {
  constructor(...a) { super(...a); this.log = []; }
  next(v) {
    const c = v.cargo, was = v.st, at = v.at; super.next(v); if (!this.steps || !c) return;
    if (was === 'load' && v.st === 'full' && [c.from, c.to].includes(PLACE)) this.log.push({ t: this.t, what: c.from === PLACE ? 'out' : 'way', ship: v.name, f: v.f.id, kg: c.kg, items: c.items.map(i => ({ ...i })), to: c.to });
    if (was === 'full' && c.to === PLACE) this.log.push({ t: this.t, what: 'in', ship: v.name, f: v.f.id, kg: c.kg, items: c.items.map(i => ({ ...i })), from: c.from });
  }
  step() { super.step(); if (this.steps && Math.abs(this.t % 1) < 1e-6) (this.hours ??= []).push({ t: Math.round(this.t), fe: this.P.gorn.stock.ore_fe / T, ti: this.P.gorn.stock.ore_ti / T, heap: (this.P.rudny.stock.ore_fe + this.P.rudny.stock.ore_ti) / T, ore: this.P.gorn.lines.map(l => !l.stop && (l.avg ?? 0) > 0.02) }); }
}
const folk = JSON.parse(fs.readFileSync(here('outpost.json'), 'utf8')), w = new Day(read(), folk, { seed }).warm(30).begin().run(45);
const L = w.ledger(); if (Object.values(L.gap).some(Boolean) || L.money) throw new Error('the books do not close');
const good = Object.fromEntries(w.d.goods.map(g => [g.id, g.name])), near = new Set(['rudny', 'gorn', 'kordon', 'kupol']), full = d => w.events.filter(e => e.t >= (d - 1) * 24 && e.t < d * 24 && (near.has(e.at) || e.who)).reduce((a, e) => a + (e.who ? 3 : 1), 0) - (w.log.filter(e => e.t >= (d - 1) * 24 && e.t < d * 24).length ? 0 : 99);
const DAY = +(process.argv[3] || Array.from({ length: 45 }, (_, i) => i + 1).sort((a, b) => full(b) - full(a))[0]), t0 = (DAY - 1) * 24, inside = e => e.t >= t0 && e.t < t0 + 24;
const day = w.log.filter(inside), ev = w.events.filter(e => inside(e) && near.has(e.at) || inside(e) && e.who), all = d => w.log.filter(e => e.t >= (d - 1) * 24 && e.t < d * 24);
const rows = Array.from({ length: 24 }, (_, h) => { const a = t0 + h, x = day.filter(e => e.t >= a && e.t < a + 1), o = x.filter(e => e.what === 'out'), i = x.filter(e => e.what === 'in'), s = w.hours.find(q => q.t === a) || {}, say = ev.filter(e => e.t >= a && e.t < a + 1).map(e => `**${clock(e.t)}** ${e.text}`);
  const ships = o.reduce((m, e) => { const k = e.f === 'oboz' ? '«Обоз»' : '«Вол»'; (m[k] ??= []).push(e.kg / T); return m; }, {});
  return `| ${clock(a)} | ${Object.entries(ships).map(([k, v]) => `${k}${v.length > 1 ? ' × ' + v.length : ''}, ${n(v.reduce((p, q) => p + q, 0))} т`).join('; ') || '–'} | ${i.map(e => `${e.items.map(q => good[q.g]).join(', ')}, ${n(e.kg)} кг`).join('; ') || '–'} | ${n(s.heap)} | ${n(s.fe)} и ${n(s.ti)} | ${say.join('<br>') || ''} |`; });
const mean = f => { let s = 0; for (let d = 1; d <= 45; d++) s += f(all(d)); return s / 45; }, outs = x => x.filter(e => e.what === 'out'), quiet = Array.from({ length: 45 }, (_, i) => i + 1).filter(d => !w.events.some(e => e.t >= (d - 1) * 24 && e.t < d * 24 && (e.at === 'rudny' || e.at === 'gorn'))).length;
const F = Object.fromEntries(w.d.fleets.map(f => [f.id, f])), road = w.d.roads, km = road.list.find(x => [x.a, x.b].includes(PLACE) && [x.a, x.b].includes('gorn')).km, one = f => 2 * km / road.km_h * 60 + 2 * (f.cap_t / f.th + f.dock_h) * 60, oboz = w.log.filter(e => e.what === 'out' && e.f === 'oboz').length / 45, cars = F.oboz.n + F.truck.n + F.tank.n;
const G = w.P.gorn, iron = G.cap.ore_fe / T, eat = w.led.eaten.ore_fe / T / 45, FAST = 12, spell = (cap, day) => cap / day * 24;
fs.writeFileSync(here('day.md'), `# Сутки аванпоста и что значит «сутки за два часа»

Статус: **v3, 25 декабря 2026.** Собрано \`day.mjs\`: мир ${seed}, ${DAY}-е сутки, руками не править. Здесь только факты: кто уехал, кто приехал, что лежит на складе, кто
что решил. Место: рудник «Рудный-7» и то, что от него зависит.

## Что можно ускорить в двенадцать раз, а что нет

Лёша, 25 декабря, 22:35: «Длину дня. Давай 2 часа». Проверил, что это значит для тонн.

| Что | В двенадцать раз быстрее | Почему |
| --- | --- | --- |
| Свет, смены, сон, долги, решения людей | да | это часы, а не вес |
| Волна от беды | да, если склады в двенадцать раз меньше | волна идёт со скоростью, с какой пустеет склад |
| Кран у фидера | да, на пределе | ${F.feeder.cap_t} т за ${n(F.feeder.cap_t / F.feeder.th * 60 / FAST)} минут вместо ${n(F.feeder.cap_t / F.feeder.th * 60)}: кассета каждые ${n(22 / (F.feeder.th * FAST / 3600))} секунд |
| Стрелы танкера | нет | ${n(F.tanker.th / 3600)} т воды в секунду уже сейчас; в двенадцать раз быстрее труба не пропустит |
| Дорога | нет | круг «Обоза» ${n(one(F.oboz))} минут, он ходит ${n(oboz)} раз в сутки и занят ${n(oboz * one(F.oboz) / 60)} часов. Чтобы успеть за два часа, нужно ${n(cars * FAST)} машин вместо ${cars} |
| Руки | нет | человек за час делает работу одного часа |

**Мой вывод.** Сутки в два часа это свет, смены, решения и маленькие склады. Тонны, рейсы и деньги идут как в жизни. За игровые сутки «Рудный-7» отдаёт
двенадцатую часть того, что ниже: одну машину в ${n(24 * 60 / mean(x => outs(x).length))} минут, а не одну в минуту. Игра так уже и устроена: её линии считаны в минутах игрока, а
складов хватает на 15–20 минут.

## Сутки часа за часом

Сутки выбраны самые полные из сорока пяти. Обычные тише: ${quiet} суток из 45 на руднике и в «Горне» не случилось ничего, кроме рейсов. В среднем за сутки
с рудника уходит ${n(mean(x => outs(x).length))} машин и ${n(mean(x => outs(x).reduce((a, e) => a + e.kg / T, 0)))} т руды. Людей на «Обозе» в данных один Данила, а ездит он круглые сутки: водителей нужно хотя бы трое.

| Час | Ушло с рудника | Приехало | Руды в бункерах, т | У «Горна» железной и титановой, т | Что случилось |
| --- | --- | --- | --- | --- | --- |
${rows.join('\n')}

Полный склад «Горна» держит ${n(iron)} т железной руды, это ${n(spell(iron, eat))} часов его работы. Потеря десяти тонн на дороге это ${n(10 / eat * 24 * 60)} минут работы: печь её не замечает.
`);
console.log('day.md', day.length, 'moves,', ev.length, 'events; quiet days', quiet);
if (process.argv[4]) for (let d = 1; d <= 45; d++) console.log(d, w.events.filter(e => e.t >= (d - 1) * 24 && e.t < d * 24 && (near.has(e.at) || e.who)).length, w.events.filter(e => e.who && e.t >= (d - 1) * 24 && e.t < d * 24).length);
