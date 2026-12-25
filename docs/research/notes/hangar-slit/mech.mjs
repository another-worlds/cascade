// The mechanics and the marks by their thresholds (README.md, Мх1…Мх7, Рз1, Рз2, written before the first run): node mech.mjs
import {P, great} from './plan.mjs';
import {MARKS, PARTS} from './marks.mjs';

const G = P.weight, L = P.lifts, S = L.block, g = 9.81, out = [], say = (id, ok, t) => out.push([ok, `${ok ? 'да ' : 'НЕТ'}  ${id}  ${t}`]);
const steps = (t) => Math.round(t / S);
let seed = 11; const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;

// ----- shelves: the north cells keep their slabs on one side of the carriage, the south cells on the other
const cells = great(), step = {L: P.cells.L.step, XL: P.cells.XL.step}; let worst = null;
const levels = {}; for (const c of cells) (levels[`${c.lift}:${c.side}:${c.y}`] ??= {kind: c.kind, n: 0}).n++;
for (const [k, v] of Object.entries(levels)) { const h = Math.ceil(G.load[v.kind] / S) * v.n * G.slab.pitch, room = step[v.kind] - 4; if (!worst || h / room > worst.h / worst.room) worst = {k, h, room, kind: v.kind}; }
say('Мх1', worst.h <= worst.room, `самая тесная полка: ${worst.kind}, стопка ${worst.h.toFixed(1)} м из ${worst.room}`);
const top = Math.min(...cells.map((c) => c.y)), carriage = G.mirror - top + G.carriage + L.blocks * G.slab.pitch;
say('Мх1а', carriage <= P.slit.y[1] - 6, `платформа внизу (${top} м): верх противовеса на ${carriage.toFixed(0)} м, блоки канатов на ${P.slit.y[1] - 6}`);

// ----- a year of trips: every slab is always somewhere, the gears never hold more than their share
const own = steps(L.own), total = [0, 1, 2].map(() => 90), store = total.slice(), shelf = {}, ships = []; let over = 0, trips = 0, short = 0;
for (let i = 0; i < 6000; i++) {
  const lift = Math.floor(rnd() * 3), leave = ships.filter((s) => s.lift === lift), out_ = leave.length && rnd() < 0.5;
  let need, at;
  if (out_) { const s = leave[Math.floor(rnd() * leave.length)]; ships.splice(ships.indexOf(s), 1); const m = s.t + (rnd() * 2 - 1) * L.gears; need = s.n; at = s.cell; over = Math.max(over, Math.abs(m - need * S)); shelf[at] -= need; store[lift] += need; }
  else {
    const xl = rnd() < 0.2, free = cells.filter((c) => c.lift === lift && c.kind === (xl ? 'XL' : 'L') && !ships.some((s) => s.cell === cells.indexOf(c))); if (!free.length) continue;
    const c = free[Math.floor(rnd() * free.length)], t = (xl ? 9000 + rnd() * (G.load.XL - 9000) : 800 + rnd() * (G.load.L - 800)); need = steps(t); if (store[lift] < need) { short++; continue; }
    at = cells.indexOf(c); over = Math.max(over, Math.abs(t - need * S)); store[lift] -= need; shelf[at] = (shelf[at] ?? 0) + need; ships.push({lift, cell: at, n: need, t: need * S});
  }
  trips++;
}
const sum = [0, 1, 2].map((k) => store[k] + cells.reduce((a, c, i) => a + (c.lift === k ? shelf[i] ?? 0 : 0), 0));
say('Мх2', sum.every((x, k) => x === total[k]) && Object.values(shelf).every((x) => x >= 0), `${trips} рейсов, у каждого лифта всё те же ${total[0]} ступеней сверх своих ${own}; плит не хватило ${short} раз: корабль ждёт на дороге`);
say('Мх3', over <= L.gears, `шестерням досталось самое большее ${over.toFixed(0)} т; взять в ячейке можно не больше ${L.gears} т`);
const roadShelf = total[0] / 2 * G.slab.pitch; say('Мх1б', roadShelf <= 2 * 24 + 4, `склад свободных плит напротив дороги: ${roadShelf.toFixed(0)} м высотой, ячеек там нет`);

// ----- power, tonnes and metres
const M = P.masts_, load = M.car + M.room + M.ship, all = load + M.weight, lack = (load - M.weight) * g, push = all * P.mast.a;      // kN
const raw = (lack + push) * P.mast.v / 1000, cruise = lack * P.mast.v / 1000, big = L.gears * g * L.v / 1000;
/** Seconds for l metres up with a full car when the motors give no more than `power` MW: the speeding up step by step, then the even part and the brake. */
export function climb(l, power = M.power) { let t = 0, y = 0, v = 0; const dt = 0.001, {a} = P.mast; while (v < P.mast.v) { const f = v > 0.1 ? power * 1000 / v : 1e9; v += Math.min(a, (f - lack) / all) * dt; y += v * dt; t += dt; } const brake = v * v / (2 * a); return t + (l - y - brake) / v + v / a; }
const l = Math.abs(P.own.y - P.storey.y), late = climb(l) - climb(l, 1e6);
say('Мх4', M.power <= 15 && cruise <= M.power && big <= 45, `мачта: на ходу ${cruise.toFixed(1)} МВт, без предела просила бы ${raw.toFixed(0)}, держим ${M.power}, наверх дольше на ${late.toFixed(1)} с; большой лифт до ${big.toFixed(0)} МВт; вниз ток возвращается`);

const up = Math.abs(P.streets.rooms.y - (M.niche - 5)), wait = 2 * Math.sqrt(up / P.mast.a), head = M.niche - 5 - 9 - (P.streets.rooms.y + P.room.h);
say('Мх5', wait <= 15 && head >= 1 && M.niche <= P.storey.y - 15, `пустая верхняя платформа уходит на ${up.toFixed(0)} м в нишу за ${wait.toFixed(1)} с, над комнатой нижней остаётся ${head.toFixed(1)} м`);
const v = P.mast.v, soft = 2 * v * v / (2 * P.mast.a), hard = 2 * v * v / (2 * M.hard), [a, b, c, d] = M.gaps;
say('Мх6', a > b && b >= soft && c - hard >= d, `навстречу на полном ходу: обычный тормоз ${soft.toFixed(0)} м из ${b}, аварийный ${hard.toFixed(0)} из ${c}, винты держат с ${d}`);

const ways = [['Carrack', 126.5, 'L'], ['корабль 150 м', 150, 'XL'], ['Reclaimer', 155, 'XL'], ['Polaris', 166, 'XL'], ['890 Jump', 210, 'XL'], ['Idris-P', 243, 'XL']].map(([n, len, k]) => { const m = Math.floor(len / G.beams.step); return [n, m, (len - (m - 1) * G.beams.step) / 2]; });
say('Мх7', ways.every((x) => x[2] <= G.beams.step), ways.map(([n, m, h]) => `${n} ${m} балок, свес ${h.toFixed(0)}`).join('; '));

const empty = MARKS.filter((x) => !PARTS[x.part] || !x.when || !x.who || !x.does || !x.from), small = MARKS.filter((x) => x.h && x.h < x.read / 200);
say('Рз1', !empty.length, `${MARKS.length} меток, пустых ${empty.length}${empty.length ? ': ' + empty.map((x) => x.id).join(', ') : ''}`);
say('Рз2', !small.length, `мелких ${small.length}${small.length ? ': ' + small.map((x) => `${x.id} ${x.h} м с ${x.read} м`).join(', ') : ''}`);
// How far a thing is seen in each light: contrast falls to one fiftieth (Koschmieder's rule).
const far = (l, y) => Math.log(50) / (l.s0 + l.sL * Math.exp(-(y - P.slit.y[0]) / l.Hs)); for (const [k, l] of Object.entries(P.light)) out.push([true, `ВИД ${k === 'lit' ? 'освещённая' : 'тёмное ущелье'}: у зала Лёши видно на ${Math.round(far(l, P.own.y) / 10) * 10} м, у дна на ${Math.round(far(l, -1000) / 10) * 10} м`]);
const lamp = MARKS.filter((m) => /огонь|огня/.test(m.sign)).length; out.push([true, `ВИД меток с собственным огнём ${lamp} из ${MARKS.length}: остальным в темноте нужна лампа рядом`]);
if (process.argv[1]?.endsWith('mech.mjs')) { console.log(out.map((x) => x[1]).join('\n')); process.exitCode = out.some((x) => !x[0]) ? 1 : 0; }
