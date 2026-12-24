// The whole public transport against the limits of transit.json:  node transit.mjs   (json: the numbers for draw.mjs)
import {readFileSync} from 'node:fs';
const say = console.log, asJson = process.argv[2] === 'json', T = JSON.parse(readFileSync(new URL('./transit.json', import.meta.url), 'utf8'));
console.log = () => {}; const M = await import('../city-people/rings.mjs'); console.log = say; process.exitCode = 0;
const {legs, nodes, homes, net, P} = M, X = {}, sum = (a) => a.reduce((x, y) => x + y, 0), n0 = (v) => Math.round(v).toLocaleString('ru-RU'), pc = (v) => `${Math.round(v * 100)} %`, min = (s) => +(s / 60).toFixed(1);
const verdict = [], judge = (id, ok, text) => { verdict.push([id, ok]); if (!asJson) say(`${id} ${ok ? 'да' : 'НЕТ'}: ${text}`); }, more = (s) => { if (!asJson) say('   ' + s); };
const t = T.train, name = (id) => nodes.get(id).name, legName = (l) => `${name(l.a)} — ${name(l.b)}`;

// ---- people through the doors at 15:00, the whole city
const doorsAt = (id, broken) => { const up = t.doors.upperAt.includes(id), w = t.doors.main[0] * t.doors.main[1] + (up ? t.doors.upper[0] * t.doors.upper[1] : 0), k = t.doors.bothSidesAt.includes(id) ? 2 : 1; return k * w - (broken ? t.doors.main[1] : 0); };
const stay = t.dwell - t.doorsMove, atDoor = [...nodes.keys()].map((id) => { const v = (M.B.use[id] ?? 0) / 2 / M.perHour; return {id, v, whole: v / doorsAt(id) / t.flow, bad: v / doorsAt(id, true) / t.flow}; }).sort((a, b) => b.bad - a.bad), worst = atDoor[0];
judge('С1', worst.bad <= stay, `${name(worst.id)}: ${n0(worst.v)} человек за стоянку, ${Math.round(worst.whole)} с, без одной двери ${Math.round(worst.bad)} с из ${stay}`);
const most = atDoor.reduce((a, b) => (b.v > a.v ? b : a)), triple = atDoor.map((q) => [q, 3 * q.whole]).sort((a, b) => b[1] - a[1]);
more(`больше всего людей: ${name(most.id)}, ${n0(most.v)} за стоянку, ${Math.round(most.whole)} с; смена втрое за полчаса: ${triple.filter((q) => q[1] > stay).map(([q, s]) => `${name(q.id)} ${Math.round(s)} с`).join(', ') || 'везде хватает'}`);
X.doors = {worst, most, triple: triple.slice(0, 6).map(([q, s]) => ({id: q.id, s}))};

// ---- the places of a train made of rooms
const count = (key, per) => { const c = T.consists[key]; return t.gates * sum(t.gateStand) * per + sum([...c.low, ...c.up].filter(Boolean).map((r) => T.rooms[r].seats + T.rooms[r].stand * per)); };
X.places = Object.fromEntries(Object.keys(T.consists).map((k) => [k, {roomy: count(k, t.roomy), dense: count(k, t.dense)}]));
const mix = T.day.shiftShare * X.places.shift.dense + (1 - T.day.shiftShare) * X.places.city.dense, need = 3 * M.B.top / M.perHour;
judge('С2', X.places.city.roomy >= 1440 && need <= mix, `«Город» ${n0(X.places.city.roomy)} просторно, ${n0(X.places.city.dense)} плотно; «Смена» ${n0(X.places.shift.roomy)} и ${n0(X.places.shift.dense)}; «Ночь» ${n0(X.places.night.roomy)}. Смена за полчаса просит ${n0(need)} на поезд, есть ${n0(mix)}`);
X.need = {day: M.B.top / M.perHour, six: M.A.top / M.perHour, triple: need, mix, share: M.B.top / M.perHour / X.places.city.roomy};
more(`в 15:00 на самом тесном перегоне ${n0(X.need.day)} человек в поезде, это ${pc(X.need.share)} просторных мест «Города»`);

// ---- freight: who eats how much, from where, over which legs
const eats = {}, add = (o, k, v) => { o[k] = (o[k] ?? 0) + v; }, six = M.D.bodies, job = six.cascade0.eats / six.cascade0.jobs, man = (six.anvil3.eats - six.anvil3.jobs * job) / six.anvil3.residents;
const jobsAt = {}; for (const h of homes) { add(eats, h.stop, h.people * man); for (const s in h.other) add(jobsAt, s, h.other[s]); }
for (const g of M.SIX) { const ends = Object.keys(M.R.bodies[g]); for (const s of ends) add(jobsAt, s, six[g].jobs / ends.length); }
for (const s in jobsAt) add(eats, s, jobsAt[s] * job);
const raw = sum(Object.values(eats)), all = M.D.city.cargoPerDay; for (const s in eats) eats[s] *= all / raw; // the places far from a stop take theirs through the stops too
const perBox = T.box.tons * T.box.fill, boxes = all / perBox / 24 * T.box.peak;
X.freight = {perDay: all / perBox, hour: all / perBox / 24, peak: boxes, served: raw / all};
const N = net(), from = (s) => N.from(s);
function haul(sources, trainsPerHour) { // boxes on the legs and at the stops, one hour; an empty box goes back for every full one
  const on = legs.map(() => [0, 0]), at = {}, moved = {steps: 0}; let km = 0;
  const go = (a, b, v) => { const F = from(a); let k = b; while (k !== a) { const [u, l] = F.prev.get(k); if (l) { on[l[0]][l[1]] += v; km += v * legs[l[0]].metres / 1000; } else if (/^steps2?$/.test(u) && /^steps2?$/.test(k)) moved.steps += v; k = u; } };
  for (const s in eats) { const v = eats[s] / all * boxes, src = sources.reduce((b, q) => (from(q).dist.get(s) < from(b).dist.get(s) ? q : b)); if (src === s) { add(at, s, 0); continue; } go(src, s, v); go(s, src, v); add(at, s, v); add(at, src, v); }
  add(at, 'steps', moved.steps / 2); add(at, 'steps2', moved.steps / 2); // changes of ring: off one train, on another
  const top = Math.max(...on.flat()), i = on.findIndex((o) => Math.max(...o) === top), H = T.hold;
  const stops = Object.entries(at).map(([id, v]) => ({id, v, per: v / 2 / trainsPerHour, hatches: H.hatches * (H.bothSidesAt.includes(id) ? 2 : 1)})).sort((a, b) => b.per / b.hatches - a.per / a.hatches);
  return {on, at, top, leg: legs[i], load: top / trainsPerHour, stops, moved: moved.steps, km};
}
const H = T.hold, room = H.cells * (H.places - H.free), day = haul(['gateN', 'gateS'], M.perHour), night = haul(['gateN', 'gateS'], 3600 / T.day.nightHeadway);
judge('С3', day.load <= 0.85 * room && night.load <= 0.85 * room, `мест ${room} из ${H.cells * H.places}; днём на перегоне ${legName(day.leg)} ${day.load.toFixed(1)} ящика в поезде, ${pc(day.load / room)}; ночью, раз в ${T.day.nightHeadway / 60} мин, ${night.load.toFixed(1)}, ${pc(night.load / room)}`);
more(`в час пик ${n0(boxes)} полных ящиков, в сутки ${n0(X.freight.perDay)}; через «Ступени» с кольца на кольцо ${n0(day.moved)} в час`);
const cycle = sum(Object.values(H.cycle)), hard = (q) => [...q.stops].map((s) => ({...s, left: s.hatches - 1, turns: Math.ceil(s.per / (s.hatches - 1) - 1e-6)})).sort((a, b) => b.per / b.left - a.per / a.left)[0], d1 = hard(day), n1 = hard(night);
judge('С4', cycle <= t.dwell - 5 && d1.per <= d1.left && n1.per <= n1.left, `обмен ящика ${cycle} с из ${t.dwell - 5}; днём теснее всего ${name(d1.id)}: ${d1.per.toFixed(1)} обмена на поезд, люков без одного ${d1.left}; ночью ${name(n1.id)}: ${n1.per.toFixed(1)} из ${n1.left}`);
const shut = haul(['store'], M.perHour), shutN = haul(['store'], 3600 / T.day.nightHeadway), s1 = hard(shut), s2 = hard(shutN);
judge('С5', s1.per <= s1.left && shut.load <= room && s2.per <= s2.left && shutN.load <= room, `кормит склад: днём ${name(s1.id)} ${s1.per.toFixed(1)} из ${s1.left}, трюм ${shut.load.toFixed(1)}; ночью ${name(s2.id)} ${s2.per.toFixed(1)} из ${s2.left}, трюм ${shutN.load.toFixed(1)} из ${room}. Запас на ${T.store.days} суток это ${n0(T.store.days * X.freight.perDay)} ящиков`);
const shortest = legs.reduce((a, b) => (b.run < a.run ? b : a)), turn = Math.floor(H.places / 2) * H.turnOne;
judge('С6', turn <= shortest.run, `ячейка на ${H.places} мест кольцом: дальний ящик у люка через ${turn} с, самый короткий перегон ${legName(shortest)} ${Math.round(shortest.run)} с`);
const shelf = Object.entries(eats).map(([id, v]) => ({id, tons: v, hour: v / perBox / 24, shelf: Math.ceil(v / perBox / 24 * T.store.shelfHours)})).sort((a, b) => b.tons - a.tons);
more(`полка на ${T.store.shelfHours} часов: ${shelf.slice(0, 6).map((q) => `${name(q.id)} ${q.shelf}`).join(', ')}; у порта ${shelf.find((q) => q.id === 'port').shelf}`);
Object.assign(X, {cycle, room, day: {load: day.load, leg: legName(day.leg), moved: day.moved, stops: day.stops, on: day.on}, night: {load: night.load, stops: night.stops.slice(0, 5)}, shut: {load: shut.load, stops: shut.stops.slice(0, 4), night: shutN.load}, d1, n1, s1, s2, turn, shortest: {name: legName(shortest), s: shortest.run}, shelf});

// ---- the depot: a room is changed, not a train
const Q = T.depot, service = sum(M.R.rings.map((r) => r.platforms)), fleet = Math.ceil(service * (1 + Q.spare)), standMin = (Q.inOut + 8 / Q.cranes * Q.roomSwap) / 60, visits = service * Q.visits, stands = Q.stands * Q.depots;
const busy = visits * standMin / 60 / 24 / stands, bad = visits * standMin / 60 / 24 / (stands - 1), rooms = Math.ceil(fleet * 8 * (1 + Q.roomSpare)), washed = service * 8 * Q.wash / 24;
judge('С7', bad <= 0.85, `поездов на линии ${service}, всего ${fleet}; сменить восемь комнат ${standMin} мин; стенды заняты ${pc(busy)}, без одного ${pc(bad)}. Комнат ${rooms}, моют сразу ${n0(washed)}`);
X.depot = {service, fleet, standMin, visits, stands, busy, bad, rooms, washed};

// ---- the rescue and the girder
const S = T.rescue, full = X.places.city.dense, longest = Math.max(...legs.filter((l) => l.near).map((l) => l.metres)), farLeg = Math.max(...legs.map((l) => l.metres));
const push = (m) => S.push.away + S.push.couple + m / S.push.speed + t.dwell * 3, leg = (v) => v / (S.leg.wide * S.leg.flow) + S.leg.down, nose = (v) => v / (S.nose.wide * S.nose.flow);
const people = X.need.day, W1 = push(farLeg), W2 = leg(people), W3 = nose(people);
judge('С8', W1 <= 1800 && leg(full) <= 1800, `толкает следующий поезд: у громад ${min(push(longest))} мин, на дальней дуге ${min(W1)}; по трапу в опору и на другой путь ${min(W2)} мин на ${n0(people)} человек, в плотном поезде ${min(leg(full))}; нос к носу ${min(W3)}`);
X.rescue = {push: min(push(longest)), pushFar: min(W1), leg: min(W2), legFull: min(leg(full)), nose: min(W3), people, longest, farLeg, under: t.long / S.span, gap: (S.span - t.long) / 2};
const w = t.weights, mass = (k, per) => w.frame + 8 * w.room + X.places[k][per] * w.man + room * T.box.tons, heavy = mass('city', 'dense'), G = T.beam, q = (heavy / t.long + G.own) * 9810, h = G.depth, area = G.flange * G.plate, I = 2 * area * (h / 2) ** 2 + 2 * G.web * h ** 3 / 12, Mx = q * G.span ** 2 / 8, sigma = Mx * h / 2 / I / 1e6, sag = 5 * q * G.span ** 4 / (384 * G.steel * 1e6 * I) * G.continuous;
judge('С9', sigma <= G.strength / 2 && sag <= G.span / 800, `поезд «Город» плотно, трюм полон: ${n0(heavy)} т; в балке ${n0(sigma)} МПа из ${G.strength}, прогиб ${(sag * 1000).toFixed(0)} мм, 1/${n0(G.span / sag)} пролёта`);
X.beam = {heavy, usual: w.frame + 8 * w.room + people * w.man + day.load * T.box.tons, sigma, sag, part: G.span / sag};
const L = T.levels, bands = [...['machines', 'people', 'freight'].flatMap((k) => [...L[k].map((b) => [k, ...b]), ...L['second way'][k].map((b) => [k + ' 2', ...b])]), ['ships', ...L.ships[0]]], cross = bands.flatMap((a, i) => bands.slice(i + 1).filter((b) => a[1] < b[2] - 1e-6 && b[1] < a[2] - 1e-6).map((b) => `${a[0]} и ${b[0]}`));
judge('С10', !cross.length, cross.length ? `общая высота: ${cross.join(', ')}` : `у ${bands.length} слоёв своя высота`);

// ---- the day, hour by hour: the drawing's own curve (flow.mjs of the city at d292a29b: three changes of shift and a day wave)
const bell = (h, a, s) => { let d = Math.abs(h - a); d = Math.min(d, 24 - d); return Math.exp(-d * d / 2 / s / s); }, c15 = M.D.city.commute, s15 = M.D.city.shop, change = (h) => [7, 15, 23].reduce((s, a) => s + bell(h, a, 0.55), 0) / 3, wave = (h) => 0.25 + 0.75 * (h > 6 && h < 22 ? Math.sin((h - 6) / 16 * Math.PI) : 0);
X.hours = [...Array(24).keys()].map((h) => ({h, people: (c15 * change(h) / change(15) + s15 * wave(h) / wave(15)) * M.B.v / (c15 + s15), boxes: X.freight.hour * (T.day.shiftHours.includes(h) ? 0.6 : 1.057), train: T.day.shiftHours.some((a) => Math.abs(h - a) <= 1 || Math.abs(h - a) === 23) ? 'shift' : h >= T.day.night[0] && h < T.day.night[1] ? 'night' : 'city'}));
X.lifts = Object.fromEntries(M.SIX.map((g) => [g, six[g].need.lifts])); X.use = M.B.use; X.eats = eats;
if (asJson) say(JSON.stringify(X)); else { say(`\nИтог: ${verdict.map(([id, ok]) => `${id} ${ok ? 'да' : 'НЕТ'}`).join(', ')}`); process.exitCode = verdict.every((v) => v[1]) ? 0 : 1; }
export {X};
