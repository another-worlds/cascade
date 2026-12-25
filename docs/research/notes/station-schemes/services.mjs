// The services of the gate station on paper: node services.mjs
// It reads services.json and stations.json and asks one question: does every service get
// what it takes from somebody, and does somebody take what it gives. Exit code 1 when a balance does not close.
//   node services.mjs json   the results for the drawings
import {readFileSync} from 'node:fs';
const read = (f) => JSON.parse(readFileSync(new URL(f, import.meta.url), 'utf8')), D = read('./services.json'), G = read('./stations.json').gate, C = read('./stations.json').common;
const ru = (v, d = 0) => v.toLocaleString('ru-RU', {maximumFractionDigits: d}), sum = (a) => a.reduce((x, y) => x + y, 0), bad = [], json = process.argv[2] === 'json', lines = [], out = {balance: {}};
const say = (t) => lines.push(t), check = (t, good) => { say(`  ${good ? 'да ' : 'НЕТ'}  ${t}`); if (!good) bad.push(t); };
// ---- resources: from outside and from the services = to the services and to the ships. the transit services (fuel, stores) take and give the same
const shipsFuel = sum(Object.values(G.ships).map((x) => x.perDay * x.fuel)), own = {tugs: 1, patrol: 1};
say('РЕСУРСЫ, в сутки');
for (const [k, r] of Object.entries(D.resources)) {
  let give = r.outside?.in ?? 0, take = 0;
  for (const s of D.services) { give += s.out[k] ?? 0; take += s.in[k] ?? 0; }
  if (k === 'power') take += D.ships.power;
  if (k === 'water') take += D.water.stored;
  // food and oxygen are passed on by the kitchens and plants, so the brought food is counted once more on the way
  out.balance[k] = {name: r.name, unit: r.unit, give, take, outside: r.outside?.in ?? 0};
  check(`${r.name}: дают ${ru(give)}, берут ${ru(take)} ${r.unit}${r.outside ? ` (снаружи ${ru(r.outside.in)}: ${r.outside.how})` : ''}`, Math.abs(give - take) <= Math.max(1, give * 0.005));
}
const byShip = sum(D.services.filter((s) => ['docks', 'terminals', 'cargo'].includes(s.id)).map((s) => s.in.water)); say(`  вода кораблям через причалы ${ru(byShip)} т, по спросу ${ru(shipsFuel)}`);
const pd = D.personDays, P = D.perPerson, home = D.services.find((s) => s.id === 'homes');
check(`кислород: ${ru(pd * P.oxygenKg / 1000)} т на ${ru(pd)} человек`, Math.abs(pd * P.oxygenKg / 1000 - home.in.oxygen) < 2);
check(`еда: ${ru(pd * P.foodKg / 1000)} т`, Math.abs(pd * P.foodKg / 1000 - home.in.food) < 2); check(`мусор из домов: ${ru(pd * P.wasteKg / 1000)} т`, Math.abs(pd * P.wasteKg / 1000 - home.out.waste) < 2);
const W = D.services.find((s) => s.id === 'water'); check(`воды возвращается ${ru(W.in.sewage / W.out.drink * 100, 1)} %, свежей доливают ${ru(W.in.water)} т`, W.in.water === G.drinkTons);
// ---- cassettes for the station itself
const own1 = sum(['food', 'goods', 'parts', 'metal'].map((k) => D.resources[k].outside.in)) / C.cassetteTons, all = sum(Object.values(G.ships).map((x) => x.perDay * x.cassettes)); check(`кассеты: станции самой нужно ${ru(own1)} из ${ru(all)} в сутки, остальное едет дальше`, own1 < all); Object.assign(out, {ownCassettes: own1, cassettes: all});
// ---- people: who works where, and does the train carry a shift
say('ЛЮДИ'); const staff = sum(D.services.map((s) => s.staff)), workers = 120000 + G.peoplePerDay['рабочие с планеты']; check(`мест работы ${ru(staff)}, работников ${ru(workers)}`, Math.abs(staff / workers - 1) < 0.02); out.staff = staff;
const T = G.train, line = 3600 / T.interval * T.people, groups = {}; for (const s of D.services) groups[s.group] = (groups[s.group] ?? 0) + s.staff; out.groups = groups;
const hours = Array(24).fill(0); // people on the train toward the stern, by the hour of the shift. homes are at km 2.9-18, so only those who work aft of km 18 ride past it
for (const s of D.services) { const aft = Math.min(...s.at.map((a) => a[0])) > 18 || ['trucks', 'repair', 'yard', 'works'].includes(s.id) ? 1 : 0.45, st = D.shiftStart[s.group]; for (const h of st) hours[(h + 23) % 24] += s.staff * aft / 3; }
const air = Object.values(G.peoplePerDay).reduce((a, b) => a + b) / 24 * C.peak, top = Math.max(...hours) / 2 + air; out.train = {hours, top, line}; check(`поезд в пересменку: в одну сторону ${ru(top)} в час, одна линия везёт ${ru(line)}, их ${T.lines}`, top <= line * T.lines); say(`  смену двумя линиями везут ${ru(top / line * 30)} мин, одной ${ru(top / line * 60)}`);
const v = T.speed; out.end2end = (57000 / v + 13 * (T.stopSeconds + v)) / 60; say(`  вся станция поездом со всеми остановками: ${ru(out.end2end)} мин`);
// ---- the freight road: cassettes past a point, tractors at work
const perTruck = 24 / 0.75 * 2, trucks = Math.ceil(2 * all / perTruck * 1.25); say(`ДОРОГА\n  тягачей с двумя кассетами, рейс 45 мин, с запасом: ${trucks}`); out.trucks = trucks;
// ---- rescue: the farthest point from the nearest post
const posts = D.services.find((s) => s.id === 'rescue').at.map((a) => a[0]).sort((a, b) => a - b); let far = Math.max(posts[0], 60 - posts.at(-1)); for (let i = 1; i < posts.length; i++) far = Math.max(far, (posts[i] - posts[i - 1]) / 2); const reach = (60 + far * 1000 / 100 + 100 / 10) / 60; check(`спасатели: до дальней точки ${ru(far, 1)} км, ${ru(reach, 1)} мин (порог 4)`, reach <= 4); Object.assign(out, {far, reach});
// ---- links: nobody is alone, every name exists
const ids = new Set(D.services.map((s) => s.id)); for (const s of D.services) for (const w of s.with) if (!['all', 'ships'].includes(w) && !ids.has(w)) check(`${s.id}: нет службы ${w}`, false);
const seen = new Set(D.services.flatMap((s) => s.with)); for (const s of D.services) if (!seen.has(s.id)) check(`${s.name}: никто с ней не связан`, false);
if (json) console.log(JSON.stringify(out)); else { console.log(lines.join('\n')); console.log(bad.length ? `\nНЕ СХОДИТСЯ: ${bad.length}` : '\nвсё сходится'); }
process.exit(bad.length ? 1 : 0);
