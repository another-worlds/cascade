// The water lift «Коромысло»: whether the water lifts the people, whether the rope holds, who is where in the minute when both cabins stand side by side.
//   node cabin.mjs              the limits К1…К8 of docs/design/city-update/cabin.md
//   node cabin.mjs marks        the table of the marks for the document
//   node cabin.mjs bake FILE    the minute of the frame for the scene; a third word is the minute after 14:00
import {fileURLToPath} from 'node:url'; import {read, place, bench, bake, clock, n0, f1} from './place.mjs';
export const G = read('./cabin.json', import.meta.url), Q = G.lift, C = G.cab; G.reader.far2 = [['l', 0, -4], ['a', -1.5, -1.6]];
const main = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1], mode = main ? process.argv[2] ?? 'check' : 'lib', J = bench(main, mode), {say, judge} = J;
export const xyz = ([k, x, y, h = 0]) => [x + (k === 'a' ? C.at : k === 'b' ? -C.at : 0), y, h];
// ---- a walk from the landing into a cabin goes through its gate
const way = (a, b) => { const p = xyz(a), q = xyz(b), g = a[0] === 'l' && b[0] !== 'l' ? b[0] : b[0] === 'l' && a[0] !== 'l' ? a[0] : null; return g ? [p, [g === 'a' ? C.at : -C.at, -2.8, 0], q] : [p, q]; };
export const L = place(G, xyz, {way}); export {clock};
// ---- the way: half of it, a minute together, the other half
const half = (Q.top - Q.low) / 2; export const ride = half / Q.speed + Q.speed / Q.gain, turn = 2 * ride + Q.midstay + Q.endstay, trips = 3600 / turn;
say(`Путь: ${Q.low}…${Q.top} м, до встречи ${n0(ride)} с, стоят ${Q.midstay} с; рейс за ${f1(turn / 60)} мин, ${f1(trips)} в час, ${n0(trips * Q.seats)} человек в час в каждую сторону`);
// ---- the weights: what hangs, what rubs, what the start asks for
const people = Q.seats * Q.man, rope = Q.ropes * Q.rope, hang = 2 * Q.empty + 2 * rope * (Q.top - Q.low), k = Q.slip + Q.start / 9.81;
export const need = (up, down) => ((up - down) + k * (hang + up + down)) / (1 - k), worst = need(people, 0), usual = need(people / 2, people / 2) + Q.mean * people; // the usual trip: half full both ways, a quarter of a cabin of difference
const pull = (Q.empty + Q.tank + people + rope * (Q.top - Q.low)) * 9.81 / 1000, safe = Q.ropes * Q.breaks / pull;
const T = Q.tonight, now = need(T.up * Q.man, T.down * Q.man), took = need(T.asked * Q.man, T.down * Q.man), day = usual * trips * Q.hours / 1000, share = day / G.water.city; say(`   вода: на полную против пустой ${n0(worst)} кг, обычно ${n0(usual)}; за сутки ${n0(day)} т; с гряды ${G.water.ridge} м до ${Q.top} м идёт сама`);
const leave = 185.5 - ride / 60, come = leave - Q.endstay / 60, f = [...L.folk(), ...G.folk.filter((p) => p.steps[0][1][0] !== 'l' && (p.steps[0][0] < come || p.steps[0][0] > leave)).map((p) => `${p.name} садится в ${clock(p.steps[0][0])}, а кабина стоит с ${clock(come)} до ${clock(leave)}`)]; judge('К1', !f.length, f.length ? f.join('; ') : `${G.folk.length} человек, шагов от ${Math.min(...G.folk.map((p) => p.steps.length))} до ${Math.max(...G.folk.map((p) => p.steps.length))}, у каждого откуда, куда, след и посильный шаг; садятся, пока кабины стоят на концах, с ${clock(come)} до ${clock(leave)}`);
const th = L.things(3.2); judge('К2', !th.length, th.length ? th.join('; ') : `вещей ${Object.keys(G.things).length}, каждую берут в каком-то шаге; ещё ${G.frame.length} частей, у каждой записана причина`);
const m = L.marks(); judge('К3', !m.length, m.length ? m.join('; ') : `${G.marks.length} видов меток, у каждой читатель, дело и буква по расстоянию`);
judge('К4', worst <= Q.tank && safe >= 8, `нужно ${f1(worst / 1000)} т, бак берёт ${f1(Q.tank / 1000)}; ${Q.ropes} канатов держат ${f1(safe)} веса`);
const busy = Q.crowd / (2 * trips * Q.seats); judge('К5', busy <= .8 && share <= .25, `в пересменку занято ${n0(busy * 100)} %; воды ${n0(day)} т в сутки, это ${n0(share * 100)} % воды города`);
judge('К6', G.marks.length >= 50, `видов ${G.marks.length}: ${L.by(9)}; чем говорят: ${L.by(3)}`);
const v = Q.speed + 9.81 * Q.late, stop = Q.speed * Q.late + 9.81 * Q.late ** 2 / 2 + v ** 2 / (2 * Q.grip); judge('К7', stop <= 3 && turn / 60 <= 5, `канат лопнул: щёки держат через ${f1(stop)} м; без тока едет как всегда, рейс ${f1(turn / 60)} мин`);
export const crowd = (t) => G.folk.map((p) => { const q = L.whereIs(p, t); return {id: p.id, at: q.at, walk: q.walk, to: q.to, do: p.steps[q.step][2]}; });
if (main && mode === 'marks') console.log(L.table({macro: 'С другого берега и из воздуха', mezo: 'С площадки и в кабине', micro: 'У руки'}));
if (main && mode === 'bake') { const t = +(process.argv[4] ?? G.now); bake(process.argv[3], 'cabin.mjs', {now: t, place: G.place, lift: Q, cab: C, crowd: crowd(t), things: Object.fromEntries(Object.entries(G.things).map(([i, q]) => [i, xyz(q[1])])), marks: G.marks.map(([id, s, o, , from, h, at]) => ({id, s, on: o, from, h, at: xyz(at)}))}); console.log(`${G.folk.length} people at ${clock(t)}`); }
say(`   сегодня в ${clock(G.now)}: вверх ${T.up}, вниз ${T.down}; наверху взяли ${n0(took)} кг на ${T.asked}, нужно ${n0(now)}, лишних ${n0(took - now)}, льют ${T.poured}`);
export const water = {now, took, worst, usual, day, share, safe, busy, stop}; J.end();
