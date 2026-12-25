// The market «Корзина» under stop 6 of line 3: how much goes through it, who is where, what every mark is for.
//   node market.mjs              the limits Р1…Р7 of docs/design/city-update/market.md
//   node market.mjs marks        the table of the marks for the document
//   node market.mjs bake FILE    the minute of the frame for the scene; a third word is the minute after 14:00
import {fileURLToPath} from 'node:url'; import {read, place, bench, bake, clock, n0, f1, far} from './place.mjs';
export const G = read('./market.json', import.meta.url), W = G.well, C = G.cradle, D = G.world;
const main = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1], mode = main ? process.argv[2] ?? 'check' : 'lib', B = bench(main, mode), {say, judge} = B;
// ---- the ramp goes down clockwise from the bridge at the south; the cradles stand in a row along its inner edge
export const angle = (turn) => Math.PI / 2 - 2 * Math.PI * turn, floor = (turn) => W.top - W.pitch * turn, onRamp = (turn, r, h = 0) => [r * Math.cos(angle(turn)), r * Math.sin(angle(turn)), floor(turn) + h];
export const turnOf = (n) => { const i = n - 1, k = Math.floor(i / C.row); return C.first + k + (i % C.row) / C.row + k / C.n; },   // every row is turned by a third of a step, so a rope passes the cradles over it
  berth = (n) => { const [x, y, z] = onRamp(turnOf(n), C.at); return [x, y, z]; };
// the green cradle rises in the middle, then its trolley takes it out to the berth
const zg = floor(turnOf(G.green.no)), T0 = 82.25, up = zg / C.up / 60, out = C.at / C.out / 60; export const green = {t0: T0, up: T0 + up, there: T0 + up + out};
export const cradleAt = (n, t) => { if (n === 13) return t < 60 ? berth(n) : [2.6, 3.4, .55]; if (n !== G.green.no || t >= green.there) return berth(n); if (t < T0) return [0, 0, .55]; if (t < green.up) return [0, 0, .55 + (zg - .55) * (t - T0) / up]; const k = (t - green.up) / out, b = berth(n); return [b[0] * k, b[1] * k, b[2]]; };
export const xyz = (a, t = G.now) => { const [k, ...q] = a; if (k === 'x') return q; if (k === 't') return onRamp(...q); const [n, o = 0, s = 0, h = 0] = q, c = cradleAt(n, t), f = angle(turnOf(n)); return [c[0] + o * Math.cos(f) - s * Math.sin(f), c[1] + o * Math.sin(f) + s * Math.cos(f), c[2] + h]; };
const step = (a) => a[0] === 't' ? [a[1], a[2]] : a[0] === 'c' ? [turnOf(a[1]), W.in + .6] : null;
const way = (a, b, t) => { const p = step(a), q = step(b), P = [xyz(a, t)]; if (p && q && !(a[0] === 'c' && b[0] === 'c' && a[1] === b[1])) { const n = Math.max(1, Math.ceil(Math.abs(q[0] - p[0]) / .02)); for (let i = 0; i <= n; i++) P.push(onRamp(p[0] + (q[0] - p[0]) * i / n, p[1] + (q[1] - p[1]) * i / n)); } P.push(xyz(b, t)); return P; };
export const L = place(G, xyz, {way}); export {clock};

// ---- how much goes through one market of ninety-four
const each = D.people / D.markets, food = D.food / D.markets, goods = D.goods / D.markets, own = D.own / D.markets, tons = food + goods, trips = Math.ceil(tons / C.load), visits = each / D.home / D.every, atOnce = visits * D.peak / D.hours * D.visit / 60, cycle = (2 * (floor(turnOf(12)) / C.up) + 2 * out * 60) / 60 + C.swap, peakTrips = trips * D.peak / D.hours;
export const flow = {each, food, goods, own, tons, trips, visits, atOnce, cycle, peakTrips, busy: peakTrips * cycle / 60, long: W.turns * 2 * Math.PI * 17, slope: W.pitch / (2 * Math.PI * 17), greens: own / C.load, portion: D.own * 1000 / D.people, enough: own * 1000 / G.green.each};
say(`Рынок: ${n0(each)} человек, за сутки ${f1(food)} т еды и ${f1(goods)} т вещей, это ${trips} люлек по ${C.load} т. Своей зелени ${f1(own)} т: одна люлька в сутки, ${n0(flow.portion * 1000)} г на человека`);
say(`   приходят ${n0(visits)} раз в сутки, в пик на рынке сразу ${n0(atOnce)} покупателей; улица ${n0(flow.long)} м с уклоном ${f1(flow.slope * 100)} %`);
say(`   люлька 14: пошла вверх в ${clock(T0)}, на высоте места в ${clock(green.up)}, у края в ${clock(green.there)}; в ${clock(G.now)} до края ${f1(C.at - Math.hypot(...cradleAt(14, G.now).slice(0, 2)))} м`);
const f = L.folk(); judge('Р1', !f.length, f.length ? f.join('; ') : `${G.folk.length} человек, шагов от ${Math.min(...G.folk.map((p) => p.steps.length))} до ${Math.max(...G.folk.map((p) => p.steps.length))}, у каждого откуда, куда, след и посильный шаг`);
const th = L.things(3.6); judge('Р2', !th.length, th.length ? th.join('; ') : `${Object.keys(G.things).length} вещей, каждую берут в каком-то шаге; ещё ${G.frame.length} частей рынка, у каждой записана причина`);
const m = L.marks(); judge('Р3', !m.length, m.length ? m.join('; ') : `${G.marks.length} видов меток, у каждой читатель, дело и буква по расстоянию`);
// ---- one shaft for all the cradles; the middle is free of the others; the green one touches nobody
const gap = Math.min(...Array.from({length: C.n}, (_, i) => i + 1).filter((n) => n !== 13).flatMap((n) => Array.from({length: C.n}, (_, i) => i + 1).filter((q) => q > n && q !== 13).map((q) => { const a = berth(n), b = berth(q); return Math.abs(a[2] - b[2]) > 5.6 ? 9 : Math.hypot(a[0] - b[0], a[1] - b[1]) - 2 * C.r; }))), ropes = Math.min(...Array.from({length: C.n}, (_, i) => i + 1).flatMap((n) => Array.from({length: C.n}, (_, i) => i + 1).filter((q) => q < n).map((q) => { const a = berth(n), b = berth(q); return Math.hypot(a[0] - b[0], a[1] - b[1]) - C.r; }))), shaft = C.at - 2 * C.r;
judge('Р4', flow.busy <= .5 && gap >= .3 && ropes >= .2 && shaft >= .3, `середина занята ${n0(flow.busy * 100)} % часа пик (${f1(peakTrips)} люльки по ${f1(cycle)} мин); между соседними люльками ${f1(gap)} м, верёвка мимо чужого борта в ${n0(ropes * 100)} см, мимо стоящих люлек середина проходит с запасом ${f1(shaft)} м`);
// ---- the ramp: people at once on the part that is walked
const area = W.turns * 2 * Math.PI * 15.5 * 5, crowdN = atOnce + G.folk.length + C.n; judge('Р5', crowdN / area <= .3 && flow.slope <= 1 / 12, `на витках ${n0(crowdN)} человек на ${n0(area)} м²: ${f1(area / crowdN)} м² на каждого; уклон ${f1(flow.slope * 100)} %, коляске можно до 8,3`);
judge('Р6', G.marks.length >= 50, `видов ${G.marks.length}: ${L.by(9)}; чем говорят: ${L.by(3)}`);
judge('Р7', flow.enough >= G.green.line && own <= C.load * 1.15, `зелени на ${n0(flow.enough)} порций по ${n0(G.green.each * 1000)} г, её привозят одной люлькой`);

// ---- the minute of the frame: the named, a queue on its round tiles, those who came to buy
export const crowd = (t) => { let s = 11; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, list = G.folk.map((p) => { const q = L.whereIs(p, t); return {id: p.id, at: q.at, walk: q.walk, to: q.to, do: p.steps[q.step][2]}; });
  for (let i = 0; i < G.green.line; i++) if (i !== 6) { const turn = 2.708 + .0092 * i; list.push({id: 'queue', no: i + 1, turn, at: onRamp(turn, 14.5 + [.1, -.3, .25, .5, -.1, .2, 0, -.35, .3, -.25, .3, 0, .4, .1][i])}); }
  const used = list.map((q) => q.at); let n = 0, tries = 0;
  for (let k = 1; k <= C.n; k++) if (![13, 14].includes(k)) for (const e of k % 3 ? [-1, 1] : [.2]) { const turn = turnOf(k) + e * .0068 + (rnd() - .5) * .002, at = onRamp(turn, 13.1 + rnd() * .12); if (used.some((u) => far(u, at) < .8)) continue; used.push(at); list.push({id: 'buyer_', turn, at, down: true, stand: true, shop: k}); n++; } /* those who buy, at the rail of a cradle */ while (n < Math.round(atOnce) - 14 && tries++ < 2000) { const down = rnd() < .62, turn = .15 + rnd() * 3.75, r = down ? 13.6 + rnd() * 2 : 16.4 + rnd() * 1.6, at = onRamp(turn, r); if (turn > 2.41 && turn < 2.95 && r < 16) continue; if (used.some((u) => far(u, at) < 1.1)) continue; used.push(at); list.push({id: 'buyer_', turn, at, down, stand: down && rnd() < .2}); n++; } return list; };
if (main && mode === 'check') say(`   в ${clock(G.now)} на рынке ${crowd(G.now).length} человек и ещё продавцы: ${G.folk.length} с именем дела, ${G.green.line - 1} в очереди за зеленью`);
B.end(); if (main && mode === 'marks') console.log(L.table({macro: 'Через проём', mezo: 'С витка', micro: 'У руки'}));
if (main && mode === 'bake') { const t = +(process.argv[4] ?? G.now); bake(process.argv[3], 'market.mjs', {...G, now: t, cradles: Array.from({length: C.n}, (_, i) => ({no: i + 1, turn: turnOf(i + 1), at: cradleAt(i + 1, t), berth: berth(i + 1), goods: G.goods[i]})), crowd: crowd(t), points: {things: Object.fromEntries(Object.entries(G.things).map(([k, q]) => [k, xyz(q[1], t)])), marks: Object.fromEntries(G.marks.map((q) => [q[0], xyz(q[6], t)]))}}); console.log(`${crowd(t).length} people at ${clock(t)}`); }
