// The local lines against the limits of README.md:  node local.mjs   (json: the numbers for draw.mjs)
// local.json: the ways, the car, the shuttle. places.json: who works where the rings do not go. The rings and their
// trips come from ../city-people/rings.mjs, so both kinds of passengers ride in one model.
import {readFileSync} from 'node:fs';
const say = console.log, asJson = process.argv[2] === 'json', read = (f) => JSON.parse(readFileSync(new URL(f, import.meta.url), 'utf8'));
console.log = () => {}; const M = await import('../city-people/rings.mjs'), T = await import('../city-transit/transit.mjs'); console.log = say; process.exitCode = 0;
const J = read('./local.json'), {places, homes: farHomes, bodies} = read('./places.json'), {homes, legs, nodes, perJob, trips, P: PL, R, part} = M, X = {};
const sum = (a) => a.reduce((x, y) => x + y, 0), n0 = (v) => Math.round(v).toLocaleString('ru-RU'), pc = (v) => `${Math.round(v * 100)} %`, min = (s) => +(s / 60).toFixed(1), flat = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const verdict = [], judge = (id, ok, text) => { verdict.push([id, ok]); if (!asJson) say(`${id} ${ok ? 'да' : 'НЕТ'}: ${text}`); }, more = (s) => { if (!asJson) say('   ' + s); };
const C = J.car, S = J.shift, W = J.walk, LIFT = 150, toBox = (p, b) => Math.hypot(Math.max(b[0] - p[0], 0, p[0] - b[2]), Math.max(b[1] - p[1], 0, p[1] - b[3]));
const roomy = (C.stand * C.roomy + C.seats), dense = (C.stand * C.dense + C.seats), trainsHour = 3600 / S.headway;

// ---- the lines: stops, legs with the points where they turn, time of a leg; a way bends a little, so it is 4 % longer than its chords
const run = (L) => { const reach = C.speed ** 2 / C.accel; return L > reach ? 2 * C.speed / C.accel + (L - reach) / C.speed : 2 * Math.sqrt(L / C.accel); };
const lines = J.lines.map((l) => { const stops = l.stops.map((s, i) => ({...s, id: `${l.id}.${i}`, line: l.id, i})), seg = stops.slice(1).map((s, i) => { const way = [stops[i].at, ...(s.via ?? []), s.at], m = sum(way.slice(1).map((q, k) => flat(way[k], q))) * 1.04; return {line: l.id, i, way, a: stops[i].id, b: s.id, m, run: run(m)}; }), metres = sum(seg.map((q) => q.m)), lap = 2 * (sum(seg.map((q) => q.run)) + stops.length * C.dwell); return {...l, stops, seg, metres, lap, trains: Math.ceil(lap / S.headway)}; });
const seg = lines.flatMap((l) => l.seg), stopsAll = lines.flatMap((l) => l.stops), ringStops = [...nodes.values()];
// No way goes through a giant: a box is the giant with its yards; the three trading ones stand on legs and are open between them.
const inside = (p, b) => p[0] > b[0] && p[0] < b[2] && p[1] > b[1] && p[1] < b[3], legOf = (p, o) => { const x = p[0] - o.mid[0], z = p[1] - o.mid[1], a = Math.abs(x * o.dir[0] + z * o.dir[1]), c = Math.abs(x * -o.dir[1] + z * o.dir[0]); return a < o.along + 12 && c > o.legs[0] - 12 && c < o.legs[1] + 12; };
const through = seg.flatMap((q) => { const hit = {}; for (let k = 1; k < q.way.length; k++) { const [a, b] = [q.way[k - 1], q.way[k]], L = flat(a, b); for (let d = 0; d <= L; d += 5) { const p = [a[0] + (b[0] - a[0]) * d / L, a[1] + (b[1] - a[1]) * d / L]; for (const [use, ...box] of bodies) { const o = J.open.of.find((x) => inside(x.mid, box)); if (o ? legOf(p, o) : inside(p, box)) hit[use] = (hit[use] ?? 0) + 5; } } } return Object.entries(hit).filter(([use, m]) => !(use === 'desk' && m <= 200)).map(([use, m]) => `${q.line}, перегон ${q.i + 1}: ${use} ${m} м`); });
if (through.length) { more(`СКВОЗЬ ГРОМАДЫ: ${through.join('; ')}`); process.exitCode = 1; }
// Who gets out where: a stop within a walk, else the shuttle from the nearest stop of the rings.
const goals = places.map((p, k) => { const near = stopsAll.filter((s) => !s.ring).map((s) => [s.id, toBox(s.at, p.box)]).filter((q) => q[1] <= J.near + 1).sort((a, b) => a[1] - b[1]), hub = ringStops.map((s) => [s.id, toBox(s.at, p.box)]).sort((a, b) => a[1] - b[1])[0]; return {k, id: p.id, use: p.use, v: p.jobs * perJob, near, hub: near.length ? null : hub, any: Math.min(...stopsAll.map((s) => toBox(s.at, p.box)), ...ringStops.map((s) => toBox(s.at, p.box)))}; });
const farHome = new Map(farHomes.map((h) => [h.id, stopsAll.map((s) => [s.id, toBox(s.at, h.box)]).sort((a, b) => a[1] - b[1])[0]]));

// ---- one net of rings and lines; `cut`: a leg of a line that is shut both ways
const H2 = S.headway / 2, change = J.change.metres / W, FEEL = J.change.feel;
function graph(cut = -1) {
  const out = new Map(), add = (a, b, t, l) => { if (!out.has(a)) out.set(a, []); out.get(a).push([b, t, l]); };
  for (const id of nodes.keys()) for (const d of [0, 1]) { add(id, `${id}>${d}`, PL.headway / 2, null); add(`${id}>${d}`, id, PL.dwell / 2, null); }
  legs.forEach((l, i) => { for (const d of [0, 1]) add(d ? `${l.b}>1` : `${l.a}>0`, d ? `${l.a}>1` : `${l.b}>0`, l.run + PL.dwell, ['ring', i, d]); });
  { const [a, b] = R.transfer.between, t = J.steps.metres / J.steps.walk; add(a, b, t + FEEL, ['steps']); add(b, a, t + FEEL, ['steps']); }
  for (const s of stopsAll) { for (const d of [0, 1]) { add(s.id, `${s.id}>${d}`, H2, null); add(`${s.id}>${d}`, s.id, C.dwell / 2, null); } if (s.ring) { add(s.id, s.ring, change + FEEL, ['change']); add(s.ring, s.id, change + FEEL, ['change']); } }
  seg.forEach((q, i) => { if (i === cut) return; for (const d of [0, 1]) add(d ? `${q.b}>1` : `${q.a}>0`, d ? `${q.a}>1` : `${q.b}>0`, q.run + C.dwell, ['line', i, d]); });
  const cache = new Map();
  return (s) => { if (cache.has(s)) return cache.get(s); const dist = new Map([[s, 0]]), prev = new Map(), done = new Set(), heap = [[0, s]];
    const push = (e) => { heap.push(e); let i = heap.length - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } }, pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[c][0] >= heap[i][0]) break; [heap[c], heap[i]] = [heap[i], heap[c]]; i = c; } } return top; };
    while (heap.length) { const [d, u] = pop(); if (done.has(u)) continue; done.add(u); for (const [v, t, l] of out.get(u) ?? []) if (d + t < (dist.get(v) ?? Infinity)) { dist.set(v, d + t); prev.set(v, [u, l]); push([d + t, v]); } }
    const o = {dist, prev}; cache.set(s, o); return o; };
}
const air = (m) => J.shuttle.wait + J.shuttle.board + m / J.shuttle.speed + J.shuttle.land;
/** All the trips of 15:00 over the net: loads of the legs both ways, minutes and changes of the far ones. */
function load(from, onlyFar = false) {
  const ring = legs.map(() => [0, 0]), line = seg.map(() => [0, 0]), use = {}, far = [], hubs = {}; let lost = 0, old = 0, steps = 0;
  const put = (F, b, v, back) => { let k = b, n = 0; while (F.prev.has(k)) { const [u, l] = F.prev.get(k); if (l) { if (l[0] === 'ring') ring[l[1]][back ? 1 - l[2] : l[2]] += v; else if (l[0] === 'line') line[l[1]][back ? 1 - l[2] : l[2]] += v; else { n++; if (l[0] === 'steps') steps += v; else use[u] = (use[u] ?? 0) + v, use[k] = (use[k] ?? 0) + v; } } k = u; } return n; };
  homes.forEach((h, i) => {
    const fh = farHome.get(h.id), s = fh && fh[1] < h.metres ? fh[0] : h.stop, walk = fh && fh[1] < h.metres ? fh[1] : h.metres, F = from(s);
    if (!onlyFar) for (const t of trips) { if (t.h !== h) continue; const ends = t.body ? Object.entries(R.bodies[t.body]) : [[t.stop, 150]], b = ends.reduce((a, e) => ((F.dist.get(e[0]) ?? 1e9) + e[1] / W < (F.dist.get(a[0]) ?? 1e9) + a[1] / W ? e : a))[0]; if (!F.dist.has(b)) { lost += t.v; continue; } put(F, b, t.v / 2, false); put(F, b, t.v / 2, true); old += t.v; if (s !== h.stop) use[s] = (use[s] ?? 0) + t.v; }
    for (const g of goals) { const v = places[g.k].from[i] * perJob; if (!v) continue; const by = g.near.length ? g.near.map(([id, m]) => [id, (F.dist.get(id) ?? Infinity) + m / W]) : [[g.hub[0], (F.dist.get(g.hub[0]) ?? Infinity) + change + air(g.hub[1])]], [b, t] = by.reduce((x, y) => (y[1] < x[1] ? y : x)); if (t === Infinity) { lost += v; continue; } let n = put(F, b, v / 2, false); const real = t - n * FEEL; put(F, b, v / 2, true); if (!g.near.length) { n++; const q = hubs[b] ??= {v: 0, fly: 0}; q.v += v; q.fly += v * g.hub[1]; } else use[b] = (use[b] ?? 0) + v; far.push({v, t: real + walk / W + 2 * LIFT, n, air: !g.near.length, g, h: i}); }
  });
  const top = (on, list) => { const v = Math.max(...on.flat()), i = on.findIndex((o) => Math.max(...o) === v); return {v, i, leg: list[i]}; };
  return {ring, line, use, far, hubs, lost, old, steps, ringTop: top(ring, legs), lineTop: top(line, seg)};
}
const G = graph(), B = load(G), farV = sum(B.far.map((q) => q.v)), byLine = sum(B.far.filter((q) => !q.air).map((q) => q.v)), nameOf = (id) => nodes.get(id)?.name ?? id, legText = (q) => { const l = lines.find((x) => x.id === q.line); return `${l.name.split(',')[0]}, перегон ${q.i + 1}`; };
const atHome = sum(farHomes.map((h) => (farHome.get(h.id)[1] <= J.near ? B.use[farHome.get(h.id)[0]] ?? 0 : 0)));
if (!asJson) { say(`Вагон ${C.long} × ${C.wide} м: просторно ${roomy}, плотно ${dense}. Раз в ${S.headway} с по одному: ${n0(roomy * trainsHour)} и ${n0(dense * trainsHour)} в час в одну сторону`); for (const l of lines) say(`${l.name}: ${(l.metres / 1000).toFixed(1)} км, остановок ${l.stops.length}, из конца в конец ${min(l.lap / 2)} мин, вагонов ${l.trains}`); say(`Дальних поездок ${n0(farV)}: по линиям ${n0(byLine)}, челноком смены ${n0(farV - byLine)}\n`); }

// ---- М1 the walk
const atWall = goals.map((g) => [g.near.length ? g.near[0][1] : 0, g.v]), byFoot = goals.map((g) => [Math.min(g.any, g.near.length ? g.near[0][1] : g.any), g.v]);
judge('М1', part(atWall, 0.95) <= 400 && Math.max(...atWall.map((q) => q[0])) <= 800, `у 95 % до ${Math.round(part(atWall, 0.95))} м, дальше всех ${Math.round(Math.max(...atWall.map((q) => q[0])))} м (челнок садится у стены). Без челнока до ближайшей остановки у 95 % было бы ${n0(part(byFoot, 0.95))} м`);
// ---- М2, М3 the lines
const cap = (per) => per * trainsHour, share = (q, per, times = 1) => q.v * times / cap(per), T2 = B.lineTop; judge('М2', share(T2, roomy) <= 0.85, `${legText(T2.leg)}: ${n0(T2.v)} в час в одну сторону, ${pc(share(T2, roomy))} просторных мест`);
judge('М3', share(T2, dense, 3) <= 1, `втрое ${n0(3 * T2.v)} в час, занято ${pc(share(T2, dense, 3))} плотных мест, сцеплять вагоны не нужно`);
X.lines = lines.map((l) => { const on = seg.map((q, i) => [q, Math.max(...B.line[i]), sum(B.line[i])]).filter(([q]) => q.line === l.id), top = Math.max(...on.map((o) => o[1])), v = sum(goals.filter((g) => g.near.length && g.near[0][0].startsWith(l.id + '.')).map((g) => g.v)) + sum([...farHome].filter(([, q]) => q[0].startsWith(l.id + '.')).map(([, q]) => B.use[q[0]] ?? 0)); return {id: l.id, name: l.name, metres: l.metres, lap: l.lap, trains: l.trains, top, v, perKm: v / l.metres * 1000, stops: l.stops.map((s) => ({id: s.id, at: s.at, ring: s.ring, use: B.use[s.id] ?? 0})), ways: l.seg.map((q) => q.way), on: on.map((o) => o[2])}; });
for (const l of X.lines) more(`${l.name}: самый тесный перегон ${n0(l.top)} в час, ${pc(l.top / cap(roomy))}; поездок ${n0(l.v)}, на километр ${n0(l.perKm)}`);
// ---- М4 the rings with everybody
const places4 = T.X.places, ringRoomy = 3600 / PL.headway * places4.city.roomy, ringDense = 3600 / PL.headway * T.X.need.mix;
judge('М4', B.ringTop.v <= 0.85 * ringRoomy && 3 * B.ringTop.v <= ringDense, `самый тесный перегон колец ${nameOf(B.ringTop.leg.a)} — ${nameOf(B.ringTop.leg.b)}: ${n0(B.ringTop.v)} в час, ${pc(B.ringTop.v / ringRoomy)} просторных мест, втрое ${pc(3 * B.ringTop.v / ringDense)} плотных. Без дальних людей было ${n0(M.B.top)}. Пересадка на «Ступенях» ${n0(B.steps)} в час, было ${n0(M.B.walk)}`);
// ---- М5, М6 time and changes
const times = B.far.map((q) => [q.t, q.v]), few = sum(B.far.filter((q) => q.n <= 2).map((q) => q.v)) / farV, one = sum(B.far.filter((q) => q.n <= 1).map((q) => q.v)) / farV, wait = change + S.headway / 2, waitAir = change + J.shuttle.wait, stepsWait = J.steps.metres / J.steps.walk + PL.headway / 2;
judge('М5', part(times, 0.9) <= 37 * 60, `от двери до двери у половины ${min(part(times, 0.5))} мин, у 90 % ${min(part(times, 0.9))}; по линиям у 90 % ${min(part(B.far.filter((q) => !q.air).map((q) => [q.t, q.v]), 0.9))}, челноком ${min(part(B.far.filter((q) => q.air).map((q) => [q.t, q.v]), 0.9))}`);
judge('М6', few >= 0.9 && Math.max(wait, waitAir, stepsWait) <= 180, `не больше двух пересадок у ${pc(few)}, не больше одной у ${pc(one)}; пересадка с ожиданием: на линию ${min(wait)} мин, на челнок ${min(waitAir)}, с кольца на кольцо ${min(stepsWait)}, пешком без дорожки было бы ${min(R.transfer.metres / R.walk + PL.headway / 2)}`);
// ---- М7 a leg is shut
const time0 = new Map(B.far.map((q) => [q.h + ':' + q.g.k, q.t])), LATE = 600; let bad = {v: 0}, slow = {t: -1}, slowAll = {t: -1}, help = {v: 0}, lost7 = 0;
seg.forEach((q, i) => { const from = graph(i), L = load(from), plus = (f, t = f.t) => t - time0.get(f.h + ':' + f.g.k), all = L.far.filter((f) => f.v > 0), own = all.filter((f) => f.g.near.some(([id]) => id.startsWith(q.line + '.'))), p95 = (list, by) => part(list.map((f) => [by(f), f.v]), 0.95);
  // Whom the closed leg costs more than ten minutes, the shuttles of the shift take from the nearest stop of the rings.
  const fly = (f) => { const g = f.g, hub = ringStops.map((s) => [s.id, toBox(s.at, places[g.k].box)]).sort((a, b) => a[1] - b[1])[0], h = homes[f.h], fh = farHome.get(h.id), s = fh && fh[1] < h.metres ? fh[0] : h.stop; return (from(s).dist.get(hub[0]) - Math.max(0, f.n - 1) * FEEL) + change + air(hub[1]) + Math.min(h.metres, fh?.[1] ?? Infinity) / W + 2 * LIFT; }, sad = own.filter((f) => plus(f) > LATE), v = sum(sad.map((f) => f.v)), best = (f) => (plus(f) > LATE ? Math.min(plus(f), plus(f, fly(f))) : plus(f));
  lost7 += L.lost; if (L.lineTop.v > bad.v) bad = {v: L.lineTop.v, q}; const t = p95(own, plus), a = p95(all, plus); if (t > slow.t) slow = {t, q, v, air: p95(own, best), flights: v / 2 / (J.shuttle.seats * J.shuttle.fill)}; if (a > slowAll.t) slowAll = {t: a, q}; if (v > help.v) help = {v, q, flights: v / 2 / (J.shuttle.seats * J.shuttle.fill)}; });
judge('М7', !lost7 && share(bad, dense) <= 1 && slowAll.t <= LATE, `без пути ${n0(lost7)}; теснее всего, когда закрыт ${legText(bad.q)}: ${n0(bad.v)}, ${pc(share(bad, dense))} плотных мест; из всех дальних у 95 % плюс до ${min(slowAll.t)} мин (${legText(slowAll.q)})`);
more(`людям одной линии хуже: закрыт ${legText(slow.q)}, и у 95 % плюс ${min(slow.t)} мин; опоздавших больше чем на 10 минут ${n0(slow.v)}, их берут челноки, ${n0(slow.flights)} рейсов в час, и остаётся плюс ${min(slow.air)}. Больше всего опоздавших, когда закрыт ${legText(help.q)}: ${n0(help.v)}, ${n0(help.flights)} рейсов`);
Object.assign(X, {roomy, dense, trainsHour, farV, byLine, byAir: farV - byLine, top: B.lineTop.v, topLeg: legText(B.lineTop.leg), ringTop: B.ringTop.v, ringShare: B.ringTop.v / ringRoomy, ringTriple: 3 * B.ringTop.v / ringDense, ringLeg: `${nameOf(B.ringTop.leg.a)} — ${nameOf(B.ringTop.leg.b)}`, t50: min(part(times, 0.5)), t90: min(part(times, 0.9)), few, one, wait: min(wait), waitAir: min(waitAir), bad: {share: share(bad, dense), leg: legText(bad.q)}, slow: {t: min(slow.t), leg: legText(slow.q), v: slow.v, flights: slow.flights, air: min(slow.air)}, help: {v: help.v, leg: legText(help.q), flights: help.flights}, slowAll: {t: min(slowAll.t), leg: legText(slowAll.q)}, topShare: share(T2, roomy), topTriple: share(T2, dense, 3), steps: B.steps, hubs: B.hubs, goals: goals.map((g) => ({id: g.id, v: g.v, air: !g.near.length, hub: g.hub?.[0], at: g.near[0]?.[0]}))});

// ---- М8 between the changes: a few cars go round and stop at a button, the rest stand on side beams behind the ends
const Q = J.quiet, quiet = lines.map((l) => { const round = 2 * l.metres / Q.speed + 2 * l.stops.length * Q.stay, cars = Math.ceil(round / Q.every); return {id: l.id, cars, gap: round / cars, stand: l.trains - cars}; }), moving = sum(quiet.map((l) => l.cars)), whole = sum(lines.map((l) => l.trains)), gap = Math.max(...quiet.map((l) => l.gap)), stand = Math.max(...quiet.map((l) => l.stand));
judge('М8', 0.95 * gap <= 300 && moving <= whole / 3, `и днём и ночью раз в ${min(gap)} мин, у 95 % ждать до ${min(0.95 * gap)}; ездит ${moving} вагонов из ${whole}, ${pc(moving / whole)}; остальные ${whole - moving} стоят за концами линий, у одного конца до ${Math.ceil(stand / 2)}`);
X.quiet = {gap: min(gap), w95: min(0.95 * gap), moving, whole, share: moving / whole, lines: quiet, atEnd: Math.ceil(stand / 2)};
// ---- М9 the boxes of the far places
const boxes = (list) => sum(list.map((g) => places[g.k].jobs)) * J.box.perJob / J.box.tons, onLines = goals.filter((g) => g.near.length), boxLine = boxes(onLines), boxAir = boxes(goals) - boxLine, ride = sum(lines.map((l) => l.lap)) / lines.length + J.box.exchange * 2 * C.boxes * 2, can = moving * 0.8 * C.boxes * Q.hours * 3600 / ride, flights = B.far.filter((q) => q.air).reduce((s, q) => s + q.v, 0) / 2 / (J.shuttle.seats * J.shuttle.fill), per = sum(Object.values(B.hubs).map((h) => h.fly)) / sum(Object.values(B.hubs).map((h) => h.v)), turn = 2 * (J.shuttle.land + per / J.shuttle.speed) + 2 * J.shuttle.board, inAir = flights * turn / 3600, canAir = inAir * 0.8 * Q.hours * 3600 / (turn + 120);
judge('М9', can >= boxLine && canAir >= boxAir, `в сутки ${n0(boxLine)} ящиков по линиям, увезти можно ${n0(can)}; ${n0(boxAir)} челноками, можно ${n0(canAir)}`);
X.box = {line: boxLine, can, air: boxAir, canAir}; X.air = {flights, turn, inAir, per, hubs: Object.entries(B.hubs).map(([id, h]) => ({id, v: h.v, flights: h.v / 2 / (J.shuttle.seats * J.shuttle.fill)})).sort((a, b) => b.v - a.v)};
const onlyAir = farV / 2 / (J.shuttle.seats * J.shuttle.fill); X.onlyAir = {flights: onlyAir, inAir: onlyAir * turn / 3600};
const worstHub = X.air.hubs[0], padUse = worstHub.flights * J.shuttle.padStay / 3600; more(`челнок: ${n0(flights)} рейсов в час туда и столько же обратно, в воздухе ${n0(inAir)}; больше всего с «${nameOf(worstHub.id)}»: ${n0(worstHub.flights)} в час, площадок надо ${Math.ceil(padUse / 0.7)} и одну про запас. Без линий, одними челноками: ${n0(onlyAir)} рейсов в час, в воздухе ${n0(X.onlyAir.inAir)}`);
// ---- М10, М11
judge('М10', J.change.metres <= 60, `${J.change.metres} м; высоты на схеме «Пересадка»`);
judge('М11', X.lines.every((l) => l.perKm >= 500), X.lines.map((l) => `${l.name.split(',')[0]} ${n0(l.perKm)}`).join(', '));
// ---- not limits, but asked: the beam and the lifts of a mast
const K = J.beam, mass = (C.tare + dense * 0.075 + C.boxes * 4), q = (mass / C.long + K.own) * 9810, area = K.flange * K.plate, I = 2 * area * (K.depth / 2) ** 2 + 2 * K.web * K.depth ** 3 / 12, Mx = q * K.span ** 2 / 8, sigma = Mx * K.depth / 2 / I / 1e6, sag = 5 * q * K.span ** 4 / (384 * K.steel * 1e6 * I) * K.continuous, A = J.mast, cycle = 2 * A.climb / A.speed + A.doors * 2, liftHour = A.lifts * A.people * 2 * 3600 / cycle, stopTop = X.lines.flatMap((l) => l.stops.filter((s) => !s.ring && ![...farHome.values()].some((q) => q[0] === s.id))).sort((a, b) => b.use - a.use)[0];
X.beam = {mass, sigma, sag, part: K.span / sag}; X.mast = {liftHour, use: stopTop.use, one: liftHour / A.lifts};
more(`балка: полный вагон с ящиками ${n0(mass)} т, ${n0(sigma)} МПа из ${K.strength}, прогиб ${(sag * 1000).toFixed(0)} мм, 1/${n0(K.span / sag)} пролёта; лифты опоры: ${n0(liftHour)} в час, на самой людной остановке ${n0(stopTop.use)}, с одним лифтом ${pc(stopTop.use / (liftHour / A.lifts))}`);
if (asJson) say(JSON.stringify(X)); else { say(`\nИтог: ${verdict.map(([id, ok]) => `${id} ${ok ? 'да' : 'НЕТ'}`).join(', ')}`); process.exitCode = !through.length && verdict.every((v) => v[1]) ? 0 : 1; }
