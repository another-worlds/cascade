// The check of the two stations on paper: node stations.mjs
// It reads stations.json, runs the docks of run.mjs and prints what holds and what does not.
//   node stations.mjs json   every result as JSON, for the drawings
// «plan»: the schemes as they are proposed. «drawn»: the grey models of the first
// frames, 24 December. Exit code 1 when the plan breaks its own criteria; what fails
// in the drawn models is printed and is the result, not a bug.
import {readFileSync} from 'node:fs';
import {CYCLE, PLACES, report, S} from './run.mjs';
const D = JSON.parse(readFileSync(new URL('./stations.json', import.meta.url), 'utf8')), {criteria: K, common: C, gate: G, moon: M} = D;
const sum = (a) => a.reduce((x, y) => x + y, 0), vals = Object.values, ru = (v, d = 0) => v.toLocaleString('ru-RU', {maximumFractionDigits: d}), json = process.argv[2] === 'json';
const bad = [], drawn = [], lines = [], out = {gate: {}, moon: {}};
const say = (t) => lines.push(t), head = (t) => lines.push('', t), check = (text, good) => { say(`  ${good ? 'да ' : 'НЕТ'}  ${text}`); if (!good) bad.push(text); }, old = (text) => drawn.push(text);
/** waiting for one of c berths (Erlang C): the share that waits and the 95th percentile, hours */
const berths = (perHour, stay, c) => { const a = perHour * stay, load = a / c; if (load >= 1) return {load, p95: Infinity}; let b = 1; for (let i = 1; i <= c; i++) b = a * b / (i + a * b); const wait = b / (1 - load * (1 - b)); return {load, wait, p95: Math.max(0, Math.log(wait / 0.05)) / (c / stay - perHour)}; };
const trip = (l, v, a) => l / v + v / a, ballOf = (tons) => 2 * Math.cbrt(tons * 3 / (4 * Math.PI));

// ================= «Ворота»
const s = G.ships, total = sum(vals(s).map((x) => x.perDay)), hour = total / 24;
head('«ВОРОТА»: СПРОС');
for (const x of vals(s)) { x.perHour = x.perDay / 24; say(`  ${x.name.padEnd(22)} ${String(x.perDay).padStart(4)} в сутки, ${ru(x.perHour, 1).padStart(5)} в час, в пик ${ru(x.perHour * C.peak, 1)}`); }
const wish = sum(vals(G.peoplePerDay)), carried = sum(vals(s).map((x) => x.perDay * x.people));
say(`  всего ${total} прилётов в сутки, ${ru(hour)} в час, в пик ${ru(hour * C.peak)}`);
check(`люди: хотят прилететь ${ru(wish)} в сутки, корабли привозят ${ru(carried)}`, Math.abs(carried / wish - 1) < 0.02);
const cassIn = sum(vals(s).map((x) => x.perDay * x.cassettes)), giants = s.giant.perDay * s.giant.cassettes, feeders = s.feeder.perDay * s.feeder.cassettes;
check(`груз: гиганты привозят ${ru(giants)} кассет в сутки, фидеры развозят ${ru(feeders)}`, Math.abs(feeders / giants - 1) < 0.02);
const rackDays = G.rackCassettes / cassIn; check(`стеллажи: ${ru(G.rackCassettes)} кассет, запас на ${ru(rackDays, 1)} суток при ${ru(cassIn)} в сутки`, rackDays >= 3);
const fuel = sum(vals(s).map((x) => x.perDay * x.fuel)), water = fuel + G.drinkTons, brought = s.tanker.perDay * M.tankerTons;
check(`вода и топливо: нужно ${ru(water)} т в сутки, из них корабли ${ru(fuel)}, люди ${ru(G.drinkTons)}; танкеры привозят ${ru(brought)}`, brought >= water && brought < water * 1.03);
Object.assign(out.gate, {total, hour, peakHour: hour * C.peak, wish, carried, cassIn, giants, feeders, rackDays, fuel, water, brought});

head('«ВОРОТА»: МЕСТА');
out.gate.berths = {};
for (const [id, b] of Object.entries(G.berths)) {
  const x = s[id], rate = x.perHour / b.groups, top = id === 'shuttle' ? C.peak : 1, n = berths(rate * top, x.stayH, b.each), one = berths(rate * top, x.stayH, b.each - 1);
  out.gate.berths[id] = {each: b.each, groups: b.groups, load: berths(rate, x.stayH, b.each).load, top: n.load, broken: one.load, p95: n.p95 * 60, p95Broken: one.p95 * 60};
  check(`${b.where}: ${b.groups > 1 ? `${b.groups} × ` : ''}${b.each} мест, занято ${ru(n.load * 100)} %${top > 1 ? ' в пик' : ''}, ${b.timetable ? 'идут по расписанию' : `ждать до ${ru(n.p95 * 60, 1)} мин`}; без одного места ${ru(one.load * 100)} %${b.timetable ? '' : `, до ${ru(one.p95 * 60, 1)} мин (порог ${b.waitMinutes})`}`, n.load <= K.berthsBusy && one.load <= K.berthsBusyBroken && (b.timetable || one.p95 * 60 <= b.waitMinutes));
}
const dock = (id, where) => {
  const P = PLACES[id], r = report(P), k = {'обычный час': r['обычный час'], 'час пик': r['час пик']};
  check(`${where}: обычный час, ждать в среднем ${ru(k['обычный час'].mean, 1)} мин, 95 % до ${ru(k['обычный час'].p95, 1)}`, k['обычный час'].mean <= K.meanWait && k['обычный час'].p95 <= K.p95);
  check(`${where}: час пик, до ${ru(k['час пик'].p95, 1)} мин, боксы заняты до ${ru(k['час пик'].box * 100)} %`, k['час пик'].p95 <= K.p95Peak && k['час пик'].box <= K.boxes);
  check(`${where}: пара шлюзов стоит, до ${ru(r['пара шлюзов стоит'].p95, 1)} мин`, r['пара шлюзов стоит'].p95 <= K.p95Broken);
  check(`${where}: шлюз стоит в час пик, до ${ru(r['шлюз стоит в час пик'].p95, 1)} мин`, r['шлюз стоит в час пик'].p95 <= K.p95Broken);
  check(`${where}: половина тележек стоит, сели ${ru(r['половина тележек стоит'].pass * 100)} %`, r['половина тележек стоит'].pass >= K.halfTrolleysPass);
  check(`${where}: корабль из гаража по вызову за ${ru(k['обычный час'].call, 1)} мин`, k['обычный час'].call <= K.call);
  return r;
};
say(`  цикл шлюза ${CYCLE} с: садится ${S.approach + S.clamp}, крыша, воздух и вниз ${S.down}, уступает место ${S.swap}, вверх, насосы и крыша ${S.up}, улетает ${S.leave + S.clear}`);
const planned = PLACES.A.in.own * 2 * 24 === s.own.perDay && PLACES.A.in.cargo * 2 * 24 === s.cargo.perDay; check('в модель причала вошёл тот же спрос, что в таблице', planned);
out.gate.dock = dock('A', 'причал А'); out.cycle = {total: CYCLE, ...S};
const parked = G.homeShips * (1 - G.awayShare) + G.guestShips; check(`гараж: стоит ${ru(parked)} кораблей, ячеек ${ru(G.garage)}, занято ${ru(parked / G.garage * 100)} %`, parked / G.garage <= 0.9 && G.garage === PLACES.A.cells * 2);
const craneHours = 2 * s.giant.cassettes / (G.craneMovesPerHour * (G.cranesPerGiant - 1)); check(`гигант: ${2 * s.giant.cassettes} кассет туда и обратно, без одного крана ${ru(craneHours, 1)} ч из ${s.giant.stayH}`, craneHours <= s.giant.stayH - 6);
Object.assign(out.gate, {parked, craneHours});

head('«ВОРОТА»: НЕБО И ДОРОГИ');
let inTube = 0; out.gate.sky = {};
for (const [id, x] of Object.entries(s)) { const minutes = (x.tube.path / x.tube.speed + x.tube.extra) / 60, n = x.tube.path ? 2 * x.perHour * minutes / 60 : 0; out.gate.sky[id] = {minutes, ships: n, tugs: n * x.tube.tugs}; inTube += n * (1 + x.tube.tugs); if (n) say(`  ${x.name.padEnd(22)} в трубе ${ru(minutes, 1)} мин, сразу ${ru(n, 1)}${x.tube.tugs ? `, буксиров при них ${ru(n * x.tube.tugs, 1)}` : ''}`); }
const front = s.own.perHour + s.cargo.perHour + s.shuttle.perHour, lane = 3600 / C.laneGapSeconds, lanes = Math.ceil(front * C.peak / lane) + 1;
const road = 20000 / 100 / 3600 * 2 * front; say(`  всего летит в трубе ${ru(inTube, 1)}, ещё ${ru(road, 1)} на последних 20 км дороги перед входом`);
check(`вход: ${ru(front)} в час, в пик ${ru(front * C.peak)}; линий туда ${lanes}, без одной проходит ${(lanes - 1) * lane}`, (lanes - 1) * lane >= front * C.peak);
Object.assign(out.gate, {inTube, road, front, lanes});

head('«ВОРОТА»: ЛЮДИ');
const T = G.train, air = wish / 24 * C.peak, shift = G.tubeWorkers / G.shifts, one = air + shift, cap = 3600 / T.interval * T.people;
check(`поезд в пересменку: в одну сторону ${ru(one)} в час (с кораблей ${ru(air)}, смена ${ru(shift)}); одна линия везёт ${ru(cap)}, их ${T.lines}, без одной проходят все`, (T.lines - 1) * cap >= one);
const E = G.terminal, each = air / G.berths.shuttle.groups, posts = each * E.checkSeconds / 3600, area = each * E.dwellMinutes / 60 * E.m2PerPerson, width = 2 * each / 3600 / C.flowPerMetre;
check(`вокзал: ${ru(each)} человек в час в одну сторону; досмотр ${ru(posts, 1)} поста, стоит ${E.posts}; зал ожидания ${ru(area)} м²; проход ${ru(width, 1)} м, рисуем ${E.passageMetres}`, posts <= (E.posts - 1) * 0.95 && width <= E.passageMetres);
const tube = trip(T.tubeMetres, T.speed, T.pull), spoke = trip(T.spokeMetres, T.speed, T.pull);
const steps = [['по трубе до колодца', s.own.tube.path / s.own.tube.speed], ['сесть, встать в захваты', S.approach + S.clamp], ['крыша, воздух, вниз', S.down], ['пол везёт к боксу', 60], ['пешком до поезда', 150 / C.walk], ['ждать поезд', T.interval / 2], ['по трубе до середины', tube + T.stopSeconds], ['вверх к кольцу А', spoke + T.stopSeconds]], way = sum(steps.map((x) => x[1]));
say(`  путь игрока от входа в трубу до кольца А: ${ru(way / 60, 1)} мин: ${steps.map(([n, t]) => `${n} ${ru(t)} с`).join(', ')}`);
const near = 270 / C.walk / 60, far = (240 + 56 + 130 + 56 + 20) / C.walk / 60; check(`пешком до поезда из людского ряда: обычно ${ru(150 / C.walk / 60, 1)} мин, из крайнего бокса ${ru(near, 1)}; из грузового ряда, где ходит только экипаж, до ${ru(far, 1)}`, near <= K.walkToTrain);
Object.assign(out.gate, {air, shift, one, cap, each, posts, area, width, steps, way, near, far});

head('«ВОРОТА»: ВОЗДУХ ШЛЮЗОВ');
const L = G.lock, V = L.size.reduce((a, b) => a * b), H = L.hangarNow.reduce((a, b) => a * b), mwh = (v) => 101325 * v / 3.6e9, perHour = s.own.perHour + s.cargo.perHour;
const lost = V * C.airKgPerM3 * C.airLeft * perHour * 24 / 1000, press = 101325 * L.size[0] * L.size[1] / 9810, power = mwh(V) * perHour / L.efficiency / 1000, powerH = mwh(H) * perHour / L.efficiency / 1000;
say(`  камера ${L.size.join(' × ')} м: ${ru(V * C.airKgPerM3 / 1000)} т воздуха, ${ru(mwh(V), 1)} МВт·ч на откачку; воздух давит на пол и крышу с силой ${ru(press)} тонн`);
check(`насосы берут ${ru(power * 1000)} МВт, это ${ru(power / G.powerGW * 100, 1)} % энергии станции; в космос уходит ${ru(lost)} т воздуха в сутки`, power / G.powerGW < 0.02);
Object.assign(out.gate, {airTons: V * C.airKgPerM3 / 1000, mwh: mwh(V), press, powerMW: power * 1000, lost, hangarMwh: mwh(H), hangarGW: powerH});
old(`ангар ${L.hangarNow.join(' × ')} м, если откачивать его целиком, берёт ${ru(powerH, 1)} ГВт: ${ru(powerH / G.powerGW * 100)} % энергии станции. Нужна малая камера, а ангар всегда с воздухом`);
const wellsUsed = PLACES.A.gates / 2 * 2 + G.berths.shuttle.each * 2; old(`колодцев нарисовано ${G.model.wells}, работа есть для ${wellsUsed}: ${PLACES.A.gates} под малые корабли и ${G.berths.shuttle.each * 2} под челноки`);
const hall = G.model.hallJobs * G.model.hallM2PerJob / 1e6; old(`два больших зала занимают ${G.model.hallsKm2} км², их работе хватает ${ru(hall, 1)} км²`);
const fuelBall = ballOf(water * G.fuelBalls.days / G.fuelBalls.count); old(`топливные шары по ${G.model.fuelBallMetres} м хранят запас на ${ru(G.fuelBalls.count * Math.PI / 6 * G.model.fuelBallMetres ** 3 / water / 365, 1)} года; на ${G.fuelBalls.days} суток хватает ${G.fuelBalls.count} шаров по ${ru(fuelBall)} м`);
Object.assign(out.gate, {wellsUsed, hall, fuelBall});

// ================= «Архипелаг»
head('«АРХИПЕЛАГ»: ЛЁД, ВОДА, КАМЕНЬ');
const need = brought, ore = need / M.iceShare, waste = ore - need, dens = 1 / (M.iceShare / M.iceDensity + (1 - M.iceShare) / M.rockDensity), cube = M.cubeMetres ** 3 * dens, cubes = ore / cube, rock = 4 / 3 * Math.PI * M.rockHalf.reduce((a, b) => a * b) * dens;
say(`  за сутки: лёд с камнем ${ru(ore)} т, вода ${ru(need)} т, пустой камень ${ru(waste)} т; куб ${M.cubeMetres} м весит ${ru(cube)} т, их ${ru(cubes, 1)} в сутки, один раз в ${ru(24 / cubes, 1)} ч`);
check(`горы хватит на ${ru(rock / ore / 365)} лет`, rock / ore / 365 >= 50);
const cut = 24 / (cubes / M.cutters), cut1 = 24 / (cubes / (M.cutters - 1)); check(`резаки: ${M.cutters}, на куб у каждого ${ru(cut, 1)} ч; без одного ${ru(cut1, 1)} ч`, cut1 >= 6);
const melt = cubes * M.melt.cycleHours / 24, mw = (need * M.melt.mjPerTonIce + waste * M.melt.mjPerTonRock) / 86400;
check(`камеры плавления: ${M.melt.cells}, занято ${ru(melt / M.melt.cells * 100)} %, без одной ${ru(melt / (M.melt.cells - 1) * 100)} %; тепла нужно ${ru(mw)} МВт`, melt / (M.melt.cells - 1) <= K.berthsBusyBroken);
const store = M.balls.work * Math.PI / 6 * M.balls.metres ** 3, reserve = ballOf(need * M.balls.reserveDays); say(`  шары: ${M.balls.work} рабочих по ${M.balls.metres} м, это ${ru(store / need, 1)} суток; большой запас на ${M.balls.reserveDays} суток это шар ${ru(reserve)} м`);
const tb = berths(s.tanker.perHour, M.tankerStayH, M.tankerBerths), tb1 = berths(s.tanker.perHour, M.tankerStayH, M.tankerBerths - 1); check(`танкеры: ${M.tankerBerths} причала, занято ${ru(tb.load * 100)} %, без одного ${ru(tb1.load * 100)} %`, tb1.load <= K.berthsBusyBroken);
const metal = waste * M.metalShareOfRock, metalShips = M.ships.cargo * 24 * C.cassetteTons; check(`металл из камня ${ru(metal)} т в сутки, малые грузовые увозят ${ru(metalShips)} т`, Math.abs(metal / metalShips - 1) < 0.02);
say(`  обратно в выработку едет ${ru(waste - metal)} т камня в сутки, ${ru((waste - metal) / cubes)} т на каждый рейс платформы`);
Object.assign(out.moon, {need, ore, waste, dens, cube, cubes, every: 24 / cubes, years: rock / ore / 365, cut, cut1, melt: melt / M.melt.cells, melt1: melt / (M.melt.cells - 1), mw, storeDays: store / need, reserve, tankers: tb.load, tankers1: tb1.load, metal, back: waste - metal});

head('«АРХИПЕЛАГ»: ТРОС И ЛЮДИ');
const B = M.cable, hop = trip(B.hopMetres, B.speed, B.pull), loop = 2 * (hop + B.platformStop), runs = 86400 / loop;
check(`платформа: перегон ${ru(hop / 60, 1)} мин, круг «Ледник» и «Вода» ${ru(loop / 60)} мин, ${ru(runs)} рейсов в сутки при нужных ${ru(cubes, 1)}`, runs * 0.7 >= cubes);
const cabLoop = 4 * hop + 4 * B.cabinStop, cabins = Math.ceil(cabLoop / B.cabinEvery), cabCap = 3600 / B.cabinEvery * B.cabinSeats, move = (M.people['Ледник'] + M.people['Вода']) / 3 / (B.shiftMinutes / 60);
check(`кабины: каждые ${B.cabinEvery / 60} мин по ${B.cabinSeats} места, ${ru(cabCap)} человек в час; в пересменку нужно ${ru(move)}; кабин на круге ${cabins}`, cabCap >= move);
const W = M.tower, liftTrip = 2 * W.climb / W.speed + W.stops * W.stopSeconds + W.doorSeconds, liftCap = 3600 / liftTrip * W.people, towerNeed = vals(M.people).reduce((a, b) => a + b) / 3 * 2; check(`башня «Порта»: ${W.lifts} лифта по ${ru(liftCap)} человек в час в одну сторону; в пересменку нужно ${ru(towerNeed / 2)} за полчаса, без одного лифта ${ru((W.lifts - 1) * liftCap / 2)}`, (W.lifts - 1) * liftCap / 2 >= towerNeed / 2);
const pt = M.ships, arr = 24 * (pt.shuttle * M.shuttlePeople + pt.own * M.ownPeople + pt.cargo * M.cargoPeople); say(`  кораблей в «Порт» ${sum(vals(pt))} в час, людей ${ru(arr)} в сутки`);
check('в модель причала «Порта» вошёл тот же спрос', JSON.stringify(PLACES.port.in) === JSON.stringify(pt)); out.moon.dock = dock('port', 'причал «Порта»');
Object.assign(out.moon, {hop, loop, runs, cabins, cabCap, move, liftCap, towerNeed, arr});
const Q = M.model, oldCube = Q.cubeMetres ** 3 * dens; old(`куб ${Q.cubeMetres} м весит ${ru(oldCube / 1e6, 1)} млн т: такого хватает на ${ru(oldCube / ore)} суток, и на острове ничего не происходит`);
old(`${Q.balls} шаров по ${Q.ballMetres} м хранят воду на ${ru(Q.balls * Math.PI / 6 * Q.ballMetres ** 3 / need / 365, 1)} года`); old(`перегон 3 км занимает ${ru(hop / 60, 1)} мин, а не ${ru(Q.hopMinutes, 1)}: платформе нужно разогнаться и встать`);

if (json) console.log(JSON.stringify(out)); else console.log(`${lines.join('\n').trim()}\n\nВ СЕРЫХ МОДЕЛЯХ НЕ СХОДИТСЯ (${drawn.length}):\n  ${drawn.join('\n  ')}\n\nСХЕМЫ НЕ ДЕРЖАТ СВОЁ (${bad.length}):\n  ${bad.join('\n  ') || 'ничего'}`);
process.exitCode = bad.length ? 1 : 0;
