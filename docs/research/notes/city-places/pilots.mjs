// The pilots' post «Флюгер» at the mouth of the gorge: who is where, whether two berths and six pilots are enough, whether the ropes hold and the nets catch.
//   node pilots.mjs              the limits Л1…Л8 of docs/design/city-update/pilots.md
//   node pilots.mjs marks        the table of the marks for the document
//   node pilots.mjs bake FILE    the minute of the frame for the scene; a third word is the minute after 14:00
import {fileURLToPath} from 'node:url'; import {read, place, bench, bake, clock, n0, f1, far} from './place.mjs';
export const G = read('./pilots.json', import.meta.url), P = G.post, S = G.ship, F = G.flow, W = G.place;
const main = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1], mode = main ? process.argv[2] ?? 'check' : 'lib', B = bench(main, mode), {say, judge} = B;
export const xyz = (a) => { const [k, x, y, h = 0] = a; return k === 's' ? [S.at[0] + x, S.at[1] + y, h - .2] : [x, y, h]; };
// ---- a walk: along the deck of the boom, on to a wing or into the net by the ladder; the nest by the mast; the ship by the gangway
const deck = (p) => [0, p[1], 0], on = (p) => Math.abs(p[0]) <= P.deck && p[2] === 0;
const way = (a, b) => { const p = xyz(a), q = xyz(b), O = [p]; if (far(p, q) > 3 && !(a[0] === 's' && b[0] === 's')) { if (a[0] === 's') O.push([10.2, -16.6, 0], [2, -16.6, 0]); else if (!on(p)) O.push(deck(p)); if (b[0] === 's') O.push([2, -16.6, 0], [10.2, -16.6, 0]); else if (!on(q)) O.push(deck(q)); } O.push(q); return O; };
export const L = place(G, xyz, {way}); export {clock};

// ---- the traffic: a caravan is one berthing, only its first ship stops
const craft = F.shuttles + F.small, caravans = craft / F.caravan, busy = caravans * F.stay / (F.berths * 60), run = W.gorge / F.speed / 60, back = W.gorge / F.chair / 60, round = F.board + run + F.dockstay + back, each = F.pilots / caravans * 60, rest = each - round;
export const flow = {craft, caravans, busy, run, back, round, each, rest};
say(`Щель: ${n0(W.north + W.south)} м в ширину на высоте ${n0(P.height)} м, под настилом ${n0(W.floor + 17)} м; в час пик ${n0(craft)} кораблей, это ${n0(caravans)} караванов, один в ${f1(60 / caravans)} минуты`);
say(`   проводка: подойти и шагнуть ${n0(F.board)} мин, щель ${f1(run)}, у дока ${n0(F.dockstay)}, назад на кресле ${f1(back)}: вместе ${f1(round)} мин`);
const f = L.folk(); judge('Л1', !f.length, f.length ? f.join('; ') : `${G.folk.length} человек, шагов от ${Math.min(...G.folk.map((p) => p.steps.length))} до ${Math.max(...G.folk.map((p) => p.steps.length))}, у каждого откуда, куда, след и посильный шаг`);
const th = L.things(3.2); judge('Л2', !th.length, th.length ? th.join('; ') : `вещей ${Object.keys(G.things).length}, каждую берут в каком-то шаге; ещё ${G.frame.length} частей поста, у каждой записана причина`);
const m = L.marks(); judge('Л3', !m.length, m.length ? m.join('; ') : `${G.marks.length} видов меток, у каждой читатель, дело и буква по расстоянию`);
judge('Л4', busy <= .7 && rest >= 5, `два причала заняты ${n0(busy * 100)} % часа пик; ${F.pilots} лоцманов: каждый выходит раз в ${f1(each)} мин, отдыхает ${f1(rest)}`);
// ---- the ropes: the weight of the post and half of two ships; the storm along the boom and a gust across it, both ships at the berths
const g = 9.81, half = 200, slope = Math.atan(P.rise / Math.hypot(half, P.off)), weight = (P.mass + 2 * S.mass * S.pull) * g, q = (v) => .6 * v * v / 1000, along = q(P.storm) * (60 * 1.2 + 2 * 45 * .5), side = q(P.storm * Math.sin(P.turn * Math.PI / 180)) * ((P.nose - P.tail) * 4.5 * .25 * 1.4 + 90 + 2 * S.long * 6 * .9), pull = weight / 4 / Math.sin(slope) + Math.hypot(along, side) / 2 / Math.cos(slope), spare = P.breaks / pull; export const ropes = {weight, slope, along, side, pull, spare};
judge('Л5', spare >= 5, `на канат приходится до ${n0(pull / g)} т, рвётся он при ${n0(P.breaks / g)}: запас ${f1(spare)}; ветер ${P.storm} м/с, оба причала заняты, порыв под ${P.turn}°`);
judge('Л6', G.marks.length >= 50, `видов ${G.marks.length}: ${L.by(9)}; чем говорят: ${L.by(3)}`);
// ---- the nets: under every place of work
const caught = (p) => G.nets.filter(([, x0, y0, x1, y1]) => p[0] >= x0 - .2 && p[0] <= x1 + .2 && p[1] >= y0 && p[1] <= y1).map((k) => p[2] - k[5]).filter((d) => d >= -.01), drop = []; for (const p of G.folk) for (const s of p.steps) { if (s[1][0] === 's' || s[1][3] > 5) continue; const c = caught(xyz(s[1])); drop.push([c.length ? Math.min(...c) : 99, `${p.name} в ${clock(s[0])}`]); } drop.sort((a, b) => b[0] - a[0]);
judge('Л7', drop[0][0] <= 3, `самое глубокое падение ${f1(drop[0][0])} м (${drop[0][1]}); слухач в гнезде на ремне, в челноке поручни`);
// ---- the turn: whoever stands on the ring that does not turn is out of the way of the boom
const reach = (p) => { const r = Math.hypot(p[0], p[1]), a = Math.atan2(p[0], p[1]), hit = []; for (let d = -P.turn; d <= P.turn; d++) { const b = a - d * Math.PI / 180, x = r * Math.sin(b), y = r * Math.cos(b); if (Math.abs(x) <= P.deck + .3 && y > -51 && y < 43 || x > 0 && x < 10.5 && y > -30 && y < -7.6 || x < 0 && x > -10.5 && y > 8.4 && y < 25) hit.push(d); } return hit; };
const inway = G.folk.flatMap((p) => p.steps.filter((s) => s[1][0] === 'r').map((s) => [p.name, clock(s[0]), reach(xyz(s[1])).length])), bad = inway.filter((k) => k[2]); judge('Л8', !bad.length, bad.length ? bad.map((k) => k.slice(0, 2).join(' в ')).join('; ') : `на кольце стоят ${new Set(inway.map((k) => k[0])).size} человека, ${inway.length} шагов: стрела на ±${P.turn}° ни одного не задевает`);
// ---- the minute of the frame
export const crowd = (t) => G.folk.map((p) => { const k = L.whereIs(p, t); return {id: p.id, at: k.at, walk: k.walk, to: k.to, do: p.steps[k.step][2]}; });
if (main && mode === 'marks') console.log(L.table({macro: 'Из воздуха и с берега', mezo: 'С настила', micro: 'У руки'}));
if (main && mode === 'bake') { const t = +(process.argv[4] ?? G.now); bake(process.argv[3], 'pilots.mjs', {now: t, place: W, post: P, ship: S, nets: G.nets, crowd: crowd(t), things: Object.fromEntries(Object.entries(G.things).map(([k, v]) => [k, xyz(v[1])])), marks: G.marks.map(([id, s, o, , from, h, at]) => ({id, s, on: o, from, h, at: xyz(at)}))}); console.log(`${G.folk.length} people at ${clock(t)}`); }
B.end();
