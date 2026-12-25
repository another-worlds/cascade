// The rush hour of the gate station and its quiet hour: who stands where and why, second by second. After the words of Alex of 25.12.2026, 15:55:
// «усеем ее мелкими детализациями, основанными на тактической нагрузке определенного часа пик». node rush.mjs DAY.json [OUT.json] prints the two moments; DAY.json is `node traffic.mjs day`.
// The hour is found by the count, not chosen by eye: hours() adds up the loads of all joints. Every number without a source is a guess by Claude.
import {readFileSync, writeFileSync} from 'node:fs';
import {TRAIN, platforms} from './nets.mjs';
import {start, step} from './flow.mjs';
const rnd = (a) => () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
/** the sum of the loads of all joints for every ten minutes of a day */
export function hours(D) { const S = start(D), L = []; while (S.t < 1440) step(D, S); for (let m = 0; m < 1440; m++) { step(D, S); if (m % 10 === 0) L.push([m, D.joints.reduce((a, j) => a + S.J[j.id].load, 0) + platforms(m).load]); } return L; }
// ---------------------------------------------------------------- the port, second by second
const LANE = 9.668, HOP = {gate: 25 / 60, lift: 40};          // people a second through one frame; people in one cabin
export function port(T, at, o = {}) {
  const from = at - 5400, R = rnd(o.seed ?? 7), G = T.gates, K = (id) => T.moves.filter((m) => G[m[0]].id === id && m[3] > from - 3600 && m[1] < at + 7200), add = (A, s, n) => { const i = Math.floor(s - from); if (i >= 0 && i < A.length) A[i] += n; }, N = at - from + 1, hall = new Float64Array(N), scale = new Float64Array(N), out = [];
  const sh = K('shuttle'), tr = K('trader'), carts = [];
  for (const [g, e, l, u] of sh) { const p = G[g], walk = ((11.5 - p.y) * 1000 + 180) / 1.9; for (let i = 0; i < 70; i++) { add(hall, l + 100 + i * 2.2 + walk * (.85 + R() * .4), 1); add(hall, u - 600 - R() * 1300, 1); }          // off the shuttle one by one, by the moving walk; those who leave come early
    for (const [s, w] of [[l + 60, 1], [u - 420, -1]]) for (let c = 0; c < 2; c++) carts.push({g, t: s + c * 45 + R() * 60, w}); }          // two trains of carts bring food and linen, two take the baggage and the rubbish away
  for (const [g, e, l] of tr) add(scale, l + 420 + R() * 600, 1);
  let q = 0, lq = 0, sq = 0, sBusy = [0, 0], ql = [], pass = 0; const scales = 2 - (o.scaleOut ?? 0);
  for (let i = 0; i < N; i++) { q += hall[i]; const go = Math.min(q, HOP.gate * (6 - (o.gateOut ?? 0))); q -= go; pass += go; lq += go * .55; if (i % 10 === 0) lq = Math.max(0, lq - HOP.lift * 10 / 120 * (12 - (o.liftOut ?? 0)) * .8); sq += scale[i]; for (let s = 0; s < scales; s++) if (sBusy[s] <= i && sq >= 1) { sq--; sBusy[s] = i + 170 + R() * 50; } ql.push(q); }
  // carts on the roads: a train of carts drives its pier road and the cross road for some minutes; the stretcher with a ship stops one road of a pier at a time
  const speed = 20 / 3.6, live = carts.map((c) => { const p = G[c.g], len = (Math.abs(p.y - 9.62) + Math.abs(p.x - .1)) * 1000; return {...c, len, a: c.w > 0 ? c.t - len / speed : c.t, b: c.w > 0 ? c.t : c.t + len / speed}; }).filter((c) => c.a <= at && c.b >= at - 0), tug = o.tug, rate = carts.filter((c) => c.t > at - 1800 && c.t <= at + 1800).length / 3600, side = (x) => { const p = Math.abs(x) > .65 ? .95 : .35; return Math.sign(x) * (p + (Math.abs(x) > p ? .17 : -.17)); }, meet = (c) => { const p = G[c.g], s = (p.y - LANE) * 1000 / speed; return c.w > 0 ? c.t - s : c.t + s; }, stopped = tug ? carts.filter((c) => Math.abs(side(G[c.g].x) - tug.road) < .01 && meet(c) > at - tug.since && meet(c) <= at).length : 0;
  const sky = [...sh, ...tr, ...K('small')].filter(([, e, l]) => e <= at && l > at), wait = sky.filter(([, , l]) => l - at < 420), stand = (L) => L.filter(([, , l, u]) => l <= at && u > at).length;
  return {hall: Math.round(q), hallWait: q / (HOP.gate * (6 - (o.gateOut ?? 0))) / 60, lifts: Math.round(lq), scale: Math.round(sq), scaleWait: sq * 195 / scales / 60, carts: live.length + stopped, cartsMoving: live.length, cartsStopped: stopped, cartRate: rate * 3600, piers: stand(sh), pads: stand(tr), sky: wait.length, walking: Math.round(sh.filter(([, , l]) => l <= at && l > at - 420).length * 70 * .7), boarding: Math.round(sh.filter(([, , l, u]) => l <= at && u > at && u - at < 900).length * 45)};
}
/** at 07:04 a door does not close and a train of line 1 stands for six minutes; the spare way is not open yet */
export const RUSH = 430, QUIET = 130, STUCK = ['slow', 424, 6];          // 07:10 and 02:10: inside the busiest and the quietest hour of the count
/** a count with its word in the right case: say(2, 'кассета|кассеты|кассет') */
export const say = (n, w) => { const [a, b, c] = w.split('|'), d = n % 10, h = n % 100; return d === 1 && h !== 11 ? a : d > 1 && d < 5 && (h < 12 || h > 14) ? b : c; };
const tail = (w) => { const L = w.split('|'), e = L[2].slice(L[2].indexOf(' ') < 0 ? L[2].length : L[2].indexOf(' ')); return L[0].includes(' ') ? w : L.slice(0, 2).map((x) => x + e).join('|') + '|' + L[2]; };          // «человек|человека|человек в очереди»: the tail is said once
/** the two moments with the reason of every queue. A thing goes wrong at the rush hour as it would on any day: one frame of six is out, one scale of two, a sick shuttle is carried over a road of a pier */
export function moment(T, min, broken) {
  const at = min * 60, p = port(T, at, broken ? {gateOut: 1, scaleOut: 1, liftOut: 1, tug: {road: .78, since: 110}} : {}), t = platforms(min, broken ? {stuck: STUCK} : {});
  const N = [
    ['hall', 'Зал досмотра', [-.55, 11.55], 'человек|человека|человек в очереди', p.hall, p.hallWait, broken ? 'одна рама из шести закрыта: чистят' : ''], ['lifts', 'Лифтовая площадь', [.62, 11.6], 'человек|человека|человек у кабин', p.lifts, p.lifts / (HOP.lift * .5 * 11 * .8), broken ? 'одну кабину держат для тележки с рыбой' : ''],
    ['scale', 'Весы базара', [0, 8.86], 'кассета|кассеты|кассет в хвосте', p.scale, p.scaleWait, broken ? 'вторые весы встали в 06:40, торговцы сели разом' : ''], ['cross', 'Красная поперечина', [.78, 9.668], 'поезд тележек стоит|поезда тележек стоят|поездов тележек стоят', p.cartsStopped, broken ? 2 : 0, broken ? 'носилки везут челнок к ямам, дорога пирса П3 закрыта на две минуты' : ''],
    ['carts', 'Дороги пирсов', [0, 10.4], 'поезд тележек едет|поезда тележек едут|поездов тележек едут', p.cartsMoving, 0, 'по четыре на каждый челнок'], ['piers', 'Пирсы', [.6, 10.7], 'челнок у 28 причалов|челнока у 28 причалов|челноков у 28 причалов', p.piers, 0, ''], ['pads', 'Базар', [.8, 8.3], 'торговец на 24 местах|торговца на 24 местах|торговцев на 24 местах', p.pads, 0, ''], ['sky', 'Небо над портом', [0, 6.4], 'корабль на подходе|корабля на подходе|кораблей на подходе', p.sky, 0, 'каждый по своей дорожке'],
    ['walk', 'Галереи пирсов', [-.35, 10.9], 'человек идёт к вокзалу|человека идут к вокзалу|человек идут к вокзалу', p.walking, 0, ''], ['board', 'У лифтов башен', [.95, 10.7], 'человек ждёт посадки|человека ждут посадки|человек ждут посадки', p.boarding, 0, ''],
    ...[6, 8].map((n) => ['tr' + n, n === 6 ? 'Поезд у пирсов' : 'Поезд под городом', [1.45, 2 * n - 1], 'человек|человека|человек на перроне', Math.round(t.city[n]), TRAIN.headway / 120, '']), ...[10, 17, 20, 23].map((n) => ['tr' + n, `Перрон секции ${n}`, [1, 2 * n - 1], 'человек ждёт поезда домой|человека ждут поезда домой|человек ждут поезда домой', Math.round(t.home[n]), broken ? 6 : TRAIN.headway / 120, broken ? 'поезд линии 1 стоит шесть минут: не закрылась дверь' : ''])];
  return {at: min, port: p, train: {load: t.load, full: t.full, left: t.left, home: t.home.map(Math.round), held: t.held, city: t.city.map(Math.round)}, nodes: N.map(([id, name, xy, what, n, wait, why]) => ({id, name, at: xy, what: say(n, tail(what)), n, wait: +wait.toFixed(1), why}))};
}
const hm = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
const ranked = (D) => { const A = hours(D); return A.map(([m], i) => [m, A.slice(i, i + 6).reduce((a, x) => a + x[1], 0) / 6]).slice(0, -5).sort((a, b) => b[1] - a[1]); };
/** both moments for the page: T is the day of traffic.mjs, D is system.json */
export const both = (T, D, L = ranked(D)) => ({rush: moment(T, RUSH, true), quiet: moment(T, QUIET, false), hours: {rush: hm(L[0][0]), quiet: hm(L.at(-1)[0])}});
if (process.argv[1]?.endsWith('rush.mjs')) {
  const T = JSON.parse(readFileSync(process.argv[2], 'utf8')), D = JSON.parse(readFileSync(new URL('./system.json', import.meta.url), 'utf8')), L = ranked(D);
  console.log('busiest hour from', L.slice(0, 6).map(([m, v]) => hm(m) + ' ' + v.toFixed(2)).join(', '), '| quietest hour from', L.slice(-4).map(([m, v]) => hm(m) + ' ' + v.toFixed(2)).join(', ')); const O = both(T, D, L);
  for (const k of ['quiet', 'rush']) { console.log('\n' + k, hm(O[k].at), 'train', O[k].train.load.toFixed(2), 'full after', O[k].train.full.join(',')); for (const n of O[k].nodes) console.log(`  ${n.name}: ${n.n} ${n.what}${n.wait ? ', ' + n.wait + ' min' : ''}${n.why ? ' (' + n.why + ')' : ''}`); }
  if (process.argv[3]) writeFileSync(process.argv[3], JSON.stringify(O));
}
