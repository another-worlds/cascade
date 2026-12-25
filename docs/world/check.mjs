// Proves the model: node docs/world/check.mjs. The limits were written before the first run of
// this file; when one fails, the world is changed or the failure is named in disputes.md.
// Each world lives in its own process, all at once: about half a minute.
import { fork } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { World, read, numbers, plain } from './model.mjs';

const DAYS = 60, WARM = 30;
const SHOCKS = {
  tankers: { name: '«Архипелаг» закрыт на 6 суток', shock: { day: 5, kind: 'close', at: 'arch', days: 6, name: 'буря камней в поясе' }, first: ['gate', 'water'] },
  sorting: { name: '«Сортировка» стоит 5 суток', shock: { day: 5, kind: 'break', at: 'gate', line: 'sort', days: 5, name: 'проба' }, first: ['gate', 'wares'] },
  titanium: { name: '«Печь 2» на Луне стоит 8 суток', shock: { day: 5, kind: 'break', at: 'gorn', line: 'ti', days: 8, name: 'проба' }, first: ['gate', 'alloy'] },
  membranes: { name: 'Чистка воды «Ворот» хуже 10 суток', shock: { day: 5, kind: 'break', at: 'gate', line: 'recycling', days: 10, name: 'проба' }, first: ['gate', 'water'], known: 'питьё 2,5 млн человек это 1,3 % воды, которую берут корабли: станция поломку почти не видит' },
  fields: { name: 'Северные поля стоят 12 суток', shock: { day: 5, kind: 'break', at: 'land', line: 'north', days: 12, name: 'проба' }, first: ['land', 'food'] },
};
const sum = o => Object.values(o).reduce((a, b) => a + b, 0);

function live({ seed = 1, hazards = true, shock = null }) {
  const w = new World(read(), { seed, hazards, shocks: shock ? [shock] : [] }).warm(WARM).run(DAYS), L = w.ledger();
  const busy = {}; for (const v of w.ships) { const b = busy[v.f.id] ??= { n: 0, busy: 0, all: 0, trips: 0, wait: 0 }; b.n++; b.busy += v.busy; b.all += v.busy + v.idle; b.trips += v.trips; b.wait += v.wait || 0; }
  return { gap: L.gap, waste: L.waste, moneySum: L.money, day: w.day, events: w.events, busy, turn: w.turn, led: w.led, flow: w.flow, money: w.money, raids: w.raids,
    power: Object.fromEntries(Object.values(w.P).filter(p => p.gens.length).map(p => [p.id, Math.max(...w.day.map(d => d.mw[p.id][2] < 1 ? 1 / d.mw[p.id][2] : d.mw[p.id][0] / d.mw[p.id][1]))])) };
}
if (process.send) process.on('message', job => { process.send(live(job), () => process.disconnect()); });
else {
  const job = j => new Promise((ok, no) => { const c = fork(fileURLToPath(import.meta.url)); c.on('message', ok); c.on('error', no); c.on('exit', x => x && no(new Error('exit ' + x))); c.send(j); });
  const raw = read(), d = plain(raw), seeds = [1, 2, 3, 4, 5];
  const [calm, ...rest] = await Promise.all([job({ hazards: false }), ...seeds.map(seed => job({ seed })), ...Object.values(SHOCKS).map(s => job({ hazards: false, shock: s.shock }))]);
  const lives = rest.slice(0, seeds.length), broken = Object.fromEntries(Object.keys(SHOCKS).map((k, i) => [k, rest[seeds.length + i]]));
  let bad = 0; const say = (ok, text) => { if (!ok) bad++; console.log((ok ? 'да  ' : 'НЕТ ') + text); };
  const all = [calm, ...lives, ...Object.values(broken)];

  const N = numbers(raw).filter(n => n.path !== 'version'), blank = N.filter(n => !n.tag);
  say(!blank.length, `у каждого из ${N.length} чисел есть пометка${blank.length ? ': нет у ' + blank.slice(0, 5).map(b => b.path).join(', ') : ''}`);
  const tags = {}; for (const n of N) tags[n.tag] = (tags[n.tag] || 0) + 1; console.log('     ' + Object.entries(tags).map(([k, v]) => `${k} ${v}`).join(', '));
  say(all.every(r => Object.values(r.gap).every(x => x === 0) && r.waste === 0), `масса сходится до килограмма, ${all.length} миров по ${DAYS} суток`);
  say(all.every(r => r.moneySum === 0), 'деньги сходятся до кредита');
  say(Object.values(calm.power).every(x => x <= 1), `тока хватает: самый большой спрос ${Math.round(Math.max(...Object.values(calm.power)) * 100)} % от станций`);
  const debt = Object.entries(calm.money).filter(([k]) => calm.turn[k] > 0).map(([k, v]) => [k, v / calm.turn[k]]).sort((a, b) => a[1] - b[1]), nm = k => d.places.find(p => p.id === k)?.short || k;
  say(debt[0][1] > -0.05, `никто не живёт в долг: хуже всех «${nm(debt[0][0])}», ${(debt[0][1] * 100).toFixed(1).replace('.', ',')} % оборота`);
  // alive: every line of the world works some of the time, and nobody lives on a ration in a calm world
  const last = calm.day.at(-1), still = Object.entries(last.run).filter(([, v]) => v < 0.02).map(x => x[0]);
  say(still.length <= 1, `мир не замирает: стоят ${still.length ? still.join(', ') : 'ни одной линии'}`);
  const rations = calm.events.filter(e => e.kind === 'норма' && e.t > 0); say(!rations.length, 'в спокойном мире никто не сидит на норме');
  // it does not run away: the second half of the time looks like the first
  const half = (r, g, p) => { const v = r.day.map(x => x.stock[p][g]), n = v.length / 2; return [sum(v.slice(0, n)) / n, sum(v.slice(n)) / n]; };
  const drift = []; for (const p of d.places) for (const g of Object.keys(p.goods || {})) { const [a, b] = half(calm, g, p.id), cap = p.goods[g].cap * 1000; if (Math.abs(a - b) / cap > 0.3) drift.push(`${p.short}.${g} ${Math.round(a / cap * 100)}→${Math.round(b / cap * 100)} %`); }
  say(drift.length <= 3, `мир не разбегается: запас ушёл больше чем на треть склада у ${drift.length} товаров${drift.length ? ': ' + drift.join(', ') : ''}`);
  for (const [id, b] of Object.entries(calm.busy)) { const u = b.busy / b.all; say(u < (id === 'giant' ? 1.01 : 0.9), `${id}: ${b.n} судов, заняты ${Math.round(u * 100)} %, рейсов в сутки ${(b.trips / DAYS).toFixed(1)}, ждут причала ${(b.wait / Math.max(1, b.trips)).toFixed(1)} ч`); }
  // passengers are not simulated: the count of shuttles is only checked
  for (const p of d.passengers) console.log(`     люди ${p.a}→${p.b}: ${Math.round(p.people_day / p.seats)} рейсов в сутки, челноков нужно ${Math.ceil(p.people_day / p.seats * p.trip_h / 24)}`);
  // what one break does
  for (const [k, s] of Object.entries(SHOCKS)) {
    const r = broken[k], [p, g] = s.first, cap = d.places.find(x => x.id === p).goods[g].cap * 1000, at = i => r.day[i].stock[p][g] / cap, was = i => calm.day[i].stock[p][g] / cap;
    const n = r.day.length, low = Math.max(...r.day.map((_, i) => was(i) - at(i))), i0 = r.day.findIndex((_, i) => was(i) - at(i) > low / 2), back = r.day.findIndex((_, i) => i > i0 && Math.abs(was(i) - at(i)) < 0.08);
    const up = Math.max(...r.day.map((x, i) => x.price[p][g] / calm.day[i].price[p][g])), id = r.events.find(e => e.t >= 119 && (e.text.includes(s.shock.name)))?.id, hit = new Set([id]); for (const e of r.events) if (hit.has(e.cause)) hit.add(e.id);
    const chain = r.events.filter(e => hit.has(e.id) && !e.kind.match(/починили|открыт|вернулся|пошла|сняли|прошла|есть/)), places = new Set(chain.map(e => e.at));
    const lost = Object.keys(r.led.made).reduce((a, x) => a + Math.max(0, calm.led.made[x] + calm.led.dug[x] - r.led.made[x] - r.led.dug[x]), 0) / 1000;
    const seen = low > 0.1 && up > 1.03; if (!seen && s.known) console.log(`изв. ${s.known}`); say(seen || !!s.known, `${s.name}: запас «${d.goods.find(x => x.id === g).name}» просел на ${Math.round(low * 100)} % склада, цена выросла на ${Math.round((up - 1) * 100)} %`);
    say(back > 0, `     вернулось на ${back > 0 ? r.day[back].day : '…'}-е сутки; событий по цепочке ${chain.length} в ${places.size} местах; недоделано всего ${Math.round(lost).toLocaleString('ru')} т`);
  }
  console.log(`     в пяти обычных мирах за ${DAYS} суток: событий ${lives.map(r => r.events.length).join(', ')}; налётов ${lives.map(r => r.raids).join(', ')}`);
  console.log(bad ? `Не сошлось: ${bad}` : 'Всё сошлось'); process.exitCode = bad ? 1 : 0;
}
