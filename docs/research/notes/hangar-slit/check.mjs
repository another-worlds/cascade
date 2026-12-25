// The slit by its thresholds (README.md, Щ1…Щ10, written before the first run): node check.mjs
import {P, column, count, great, masts, rock} from './plan.mjs';

const leg = (l, {v, a}) => (l = Math.abs(l), l < v * v / a ? 2 * Math.sqrt(l / a) : l / v + v / a);
const out = [], say = (id, ok, text) => out.push(`${ok ? 'да ' : 'НЕТ'}  ${id}  ${text}`), min = (s) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;
const p95 = (a, q = 0.95) => a.slice().sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(a.length * q))];
let seed = 7; const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;

// ----- the pilot's own way: what the game measures today, with the ride of the room replaced
const own = P.own, GAME = {down: 115, up: 133, ride: 45};           // docs/plans/gameplay/hangars.md: 1:55, 2:13, 45 s
// Two slides with a stop between: gates 1 and 2 are never open together, so the room waits in the chamber while one shuts and the other opens.
const drop = leg(own.y - P.storey.y, P.mast), slide = P.room.l + own.neck + 2.5, first = P.room.l + 5.5, into = leg(first, P.mast.slide) + leg(slide - first, P.mast.slide), locks = own.locks.reduce((a, b) => a + b);
const ride = drop + into + locks;
say('Щ1', GAME.down - GAME.ride + ride <= 180, `домой ${min(GAME.down - GAME.ride + ride)}: из них вниз ${drop.toFixed(0)} с, через горловину ${into.toFixed(0)} с, ворота ${locks} с`);
say('Щ2', GAME.up - GAME.ride + ride <= 210, `наверх ${min(GAME.up - GAME.ride + ride)} обычно`);

// ----- an hour of the peak: small and medium ships, rooms on the upper street, one car on a mast
const {fleet: F} = P, S = Math.round(F.people / F.per), moves = Math.round((S + F.M) * F.day * F.peak * 2);
function hour({broken = null, rate = moves} = {}) {
  const near = masts.map((m, i) => [m.x, i]).sort((p, q) => p[0] - q[0]).slice(0, P.mast.pairs).map((x) => x[1]), free = masts.map((m, i) => (near.includes(i) ? [0, 0] : [0])), busy = masts.map(() => 0), wait = [], hit = [], cells = [];
  masts.forEach((m, i) => column(m).forEach((c) => { for (let k = 0; k < (P.cells[c.kind]?.per ?? 0); k++) if (c.kind === 'S' || c.kind === 'M') cells.push([i, c.y]); }));
  // Who flies often stands near: the cells in the order of their time to the gates, four moves of five from the nearer half.
  cells.sort((p, q) => (P.streets.rooms.y - p[1]) / P.mast.v + masts[p[0]].x / P.streets.rooms.v - (P.streets.rooms.y - q[1]) / P.mast.v - masts[q[0]].x / P.streets.rooms.v);
  const T = 4 * 3600, n = Math.round(rate * 4), calls = Array.from({length: n}, () => rnd() * T).sort((a, b) => a - b), street = {};
  for (const t of calls) {
    let [i, y] = cells[Math.floor(rnd() ** 2.4 * cells.length)], side = 0; const stuck = i === broken;
    if (stuck) { i = masts.map((m, k) => k).filter((k) => k !== broken && masts[k].side === masts[broken].side).sort((p, q) => Math.abs(masts[p].x - masts[broken].x) - Math.abs(masts[q].x - masts[broken].x)).slice(0, 2).sort((p, q) => Math.min(...free[p]) - Math.min(...free[q]))[0]; side = P.mast.pitch / P.mast.ledge; } // along the ledge to the freer neighbour
    const m = masts[i], v = leg(P.streets.rooms.y - y, P.mast), slip = leg(38, P.mast.slide) + 6, work = v * 2 + slip * 2 + side * 2;
    const car = free[i].indexOf(Math.min(...free[i])), give = free[i].length > 1 && Math.max(...free[i]) > t ? 15 : 0;       // the upper car steps into its pocket
    const start = Math.max(t, free[i][car]) + give; free[i][car] = start + work; busy[i] += work / free[i].length;
    const along = leg(Math.max(10, m.x - 40), P.streets.rooms), done = start + v + slip + side + v + along + leg(64, {v: 6, a: 1}) + 8;
    const key = m.side + ':' + (rnd() < 0.5); street[key] = (street[key] ?? 0) + 1;       // two tracks on each wall, out and in
    (stuck ? hit : wait).push(done - t);
  }
  return {wait, hit, mast: Math.max(...busy) / T, street: Math.max(...Object.values(street)) * 30 / T, n};
}
const worst = masts.map((m, i) => i).filter((i) => masts[i].x > P.own.mast)[8];
// Five different days, the worst of them counts.
const days = (run, by) => { let bad = null; for (let k = 1; k <= 5; k++) { seed = 7 + k * 1013; const x = run(); if (!bad || by(x) > by(bad)) bad = x; } return bad; };
const a = days(() => hour(), (x) => p95(x.wait)), b = days(() => hour({broken: worst}), (x) => p95(x.hit));
say('Щ3', p95(a.wait, 0.5) <= 240 && p95(a.wait) <= 360, `${moves} движений в час пик: половина до ${min(p95(a.wait, 0.5))}, 95 % до ${min(p95(a.wait))}`);
say('Щ4', p95(b.hit) <= 720, `одна мачта стоит: её корабли, 95 % до ${min(p95(b.hit))}`);
say('Щ5', a.street <= 0.85 && a.mast <= 0.85 && a.street * 2 <= 1 && b.mast <= 1, `путь на улице комнат занят до ${Math.round(a.street * 100)} %, мачта до ${Math.round(a.mast * 100)} %; один путь стоит: ${Math.round(a.street * 200)} %, одна мачта стоит: соседняя ${Math.round(b.mast * 100)} %`);

// ----- the giants: the lock at the bow, the road, a lift, sideways into the cell
function giants(down = -1) {
  const cells = great(), T = 200 * 3600, n = Math.round((F.L_h + F.XL_h) * 200), free = [0, 0, 0], took = []; let lock = 0;
  for (const t of Array.from({length: n}, () => rnd() * T).sort((x, y) => x - y)) {
    const xl = rnd() < F.XL_h / (F.L_h + F.XL_h), fit = cells.filter((c) => c.lift !== down && (c.kind === (xl ? 'XL' : 'L'))), c = fit[Math.floor(rnd() * fit.length)];
    const s = Math.max(t, lock), inside = s + P.bow.leaf_s * 2 + 120; lock = inside + P.bow.leaf_s;
    const at = Math.max(inside + leg(P.lifts.x[c.lift] - 100, P.streets.giants), free[c.lift]), up = leg(c.y - P.streets.giants.y, P.lifts), shift = leg(110, P.lifts.shift);
    free[c.lift] = at + up * 2 + shift * 2 + 60; took.push(at + up + shift + 30 - t);
  }
  return took;
}
const g = days(() => giants(), p95), h = [0, 1, 2].map((k) => p95(days(() => giants(k), p95)));
say('Щ6', p95(g) <= 1800 && Math.max(...h) <= 3600, `от носовых ворот до ячейки 95 % до ${min(p95(g))}; без одного лифта до ${min(Math.max(...h))}`);

// ----- ways as boxes across the slit: who may be where; a meeting needs a node
const H = P.slit.half, L = P.lanes, B = P.bow, X = P.slit.x, Y = [-1040, -84], lane = (s) => (s < 0 ? [-H, -H + L.side] : [H - L.side, H]);
// name, x, y, z of the box that its bodies fill
const ways = [
  ['комнаты, северная стена', X, Y, lane(-1)], ['комнаты, южная стена', [B.x[1], X[1]], Y, lane(1)], ['комнаты, южная стена над шлюзом', [X[0], B.x[1]], [B.y[1] + 6, -84], lane(1)],
  ['улица комнат, север', X, [-92, -76], lane(-1)], ['улица комнат, юг', X, [-92, -76], lane(1)],
  ['носовой шлюз', B.x, B.y, B.z], ['дорога гигантов', [B.x[1], X[1]], [-392, -330], [-64, 64]],
  ...P.lifts.x.map((x, i) => [`большой лифт ${i + 1}`, [x - 157, x + 157], Y, [-H + 4, H - 4]]),
  ['груз: тыловые шахты', X, [-1060, -20], [-H - 212, -H - 200]], ['груз: нижняя улица', X, [-756, -748], [-H - 8, -H]],
  ['люди: лифты в глухом пролёте', [P.own.people + 1, P.own.people + 16], [-1040, -20], [-H - 12, -H]],
  // Behind the upper cells runs the rift: their cargo comes round it, along the lower street and up inside the solid bay.
  ['груз: малые лифты в глухом пролёте', [P.own.people - 16, P.own.people - 1], [-1040, -96], [-H - 12, -H - 5]], ['люди: галерея', X, [-534, -526], [-H - 4, -H]]];
const NODES = [['комнаты, северная', 'улица комнат, север', 'У2 стрелка мачты'], ['комнаты, южная', 'улица комнат, юг', 'У2'], ['комнаты,', 'дорога гигантов', 'У3 переезд'], ['большой лифт', 'дорога гигантов', 'У4 пересадка гиганта'], ['носовой шлюз', 'дорога гигантов', 'У5'], ['улица комнат', 'большой лифт', 'У2: платформа лифта не поднимается выше −110'],
  ['груз: нижняя улица', 'груз: малые', 'У6 пересадка груза'], ['груз: нижняя улица', 'люди', 'У6 тыл под полом'], ['люди: лифты', 'люди: галерея', 'У7 площадка соседей']];
const over = (p, q) => p[0] < q[1] - 0.5 && q[0] < p[1] - 0.5, meet = [];
for (let i = 0; i < ways.length; i++) for (let j = i + 1; j < ways.length; j++) if ([1, 2, 3].every((k) => over(ways[i][k], ways[j][k]))) meet.push([ways[i][0], ways[j][0]]);
// The lanes of the rooms end where a great lift stands: there are no masts.
const real = meet.filter(([p, q]) => !(p.startsWith('комнаты,') && q.startsWith('большой лифт') && masts.every((m) => P.lifts.x.every((x) => Math.abs(m.x - x) >= 157 + 32))));
const bare = real.filter(([p, q]) => !NODES.some(([a, b]) => (p.startsWith(a) && q.startsWith(b)) || (q.startsWith(a) && p.startsWith(b))));
say('Щ7', !bare.length, `встреч ${real.length}, у каждой узел${bare.length ? `; без узла: ${bare.map((x) => x.join(' × ')).join(', ')}` : ''}`);

let thin = 1e9, where = '';
const probe = (n, x, y, z) => { const r = rock(x, y, z); if (r < thin) { thin = r; where = n; } };
for (const m of masts) for (const c of column(m)) { if (c.kind === 'gate') continue; const deep = c.kind === 'own' ? own.neck + own.hall[1] : c.kind === 'hall' ? 100 : P.cells[c.kind].deep, half = c.kind === 'own' ? 73 : 32; for (const q of [-half, 0, half]) probe(`${c.kind} x ${m.x} y ${c.y.toFixed(0)}`, m.x + q, c.y + (c.h ?? 0), m.side * (H + deep)); }
for (const c of great()) for (const q of [-66, 66]) probe(`${c.kind} x ${c.x}`, c.x + q, c.y + P.cells[c.kind].step, c.side * (H + P.cells[c.kind].deep));
say('Щ8', thin >= 12, `самое тонкое место ${thin.toFixed(0)} м: ${where}`);

// ----- windows sit in the solid bays; those of the south wall stand half a bay and half a floor aside
const eyes = []; for (const m of masts) { const x = m.x + P.mast.pitch / 2 + (m.side > 0 ? -9 : 9); for (let y = -150; y > -1000; y -= 60) eyes.push([m.side, x, y + (m.side > 0 ? -30 : 0)]); }
let near = 1e9; for (const [s, x, y] of eyes) if (s < 0) for (const [t, u, w] of eyes) if (t > 0) { const d = Math.hypot(x - u, y - w), sight = Math.atan2(d, 2 * H) * 180 / Math.PI; if (Math.hypot(d, 2 * H) < 400) near = Math.min(near, sight); }
say('Щ9', near >= 9, `ближайшее чужое окно в стороне на ${near.toFixed(0)}° от прямого взгляда (узкое окно видит ±8° вбок от своей оси, вниз и вверх сколько угодно)`);

// Found while the frame was drawn, after the thresholds were set: the open shield of the first gate must cover neither the window nor the neighbours' deck.
const shield = [own.mast + own.shield * 20.5 - 11.7, own.mast + own.shield * 20.5 + 11.7], clear = (a, b) => shield[1] <= a || shield[0] >= b;
say('Щ11', clear(...own.lounge) && clear(...own.stage), `(добавлен после прогона) открытый щит стоит на x ${shield.map((x) => x.toFixed(0)).join('…')}, окно ${own.lounge.join('…')}, площадка ${own.stage.join('…')}`);

// Added too: the counterweight and the gears hold the heaviest ship of the classes we take.
const L_ = P.lifts, all = L_.own + F.heaviest.t; say('Щ12', L_.blocks * L_.block >= all - L_.gears, `(добавлен после прогона) ${F.heaviest.name} ${F.heaviest.t} т и платформа ${L_.own} т: ${Math.round(all / L_.block)} блоков из ${L_.blocks}, шестерням остаётся ${Math.abs(all - Math.round(all / L_.block) * L_.block)} т из ${L_.gears}`);

// A small ship may stand on a great place (the rule of the city's hangars): a spare L takes two medium ships, a spare XL four.
const spare = Math.max(0, count.L - Math.ceil(F.L / 0.9)) * 2 + Math.max(0, count.XL - Math.ceil(F.XL / 0.9)) * 4, have = {...count, M: count.M + spare};
const need = {S, M: F.M, L: F.L, XL: F.XL}, full = Object.entries(need).map(([k, n]) => [k, n, have[k] ?? 0, n / (have[k] ?? 0)]);
say('Щ10', full.every((x) => x[3] <= 0.9), full.map(([k, n, c, r]) => `${k} ${n} из ${c} (${Math.round(r * 100)} %)`).join(', ') + `; ${spare} мест M стоят в больших ячейках`);
// The joint with the port, which is not ours to decide: one gate today turns a ship in and a ship out in 185 s (docs/plans/gameplay/hangars.md).
const cycle = 185, gates = Math.ceil(moves / (2 * 3600 / cycle) / 0.85); out.push(`СТЫК С ПОРТОМ, открыт: ${moves} движений в час пик просят ${gates} ворот при загрузке до 85 %, сейчас их ${P.storey.gates.length}`);
console.log(out.join('\n')); console.log(`мачт ${masts.length}, больших залов как у Лёши ${count.hall}, сквозных проёмов к расколу ${count.gate ?? 0}`);
process.exitCode = out.some((x) => x.startsWith('НЕТ')) ? 1 : 0;
