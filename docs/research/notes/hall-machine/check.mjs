// Four machines on one scene by the thresholds of README.md (З1…З10, written before the first run): node check.mjs
import {MARKS, PARTS} from './marks.mjs';
import {LOGS, RES} from './models.mjs';
import {CELL, HALL, MACHINE as M, MASS, PALLET, PEOPLE, PLACE as P, PUSH, WAYS as W} from './plan.mjs';

export const leg = (l, {v, a}) => (l = Math.abs(l), l < v * v / a ? 2 * Math.sqrt(l / a) : l / v + v / a);
const along = (pts, w) => pts.slice(1).reduce((s, q, i) => s + leg(Math.hypot(q[0] - pts[i][0], q[1] - pts[i][1]), w.x), 0);
const both = (p, q, w) => Math.max(leg(q[0] - p[0], w.x), leg(q[1] - p[1], w.z)), out = [], say = (id, ok, t) => out.push([ok, `${ok ? 'да ' : 'НЕТ'}  ${id}  ${t}`]);
const [X0, X1] = HALL.x, [Z0, Z1] = HALL.z, floor = (X1 - X0) * (Z1 - Z0), push = leg(P.table[1] - P.room[1], PUSH);
/** Down, take hold, up, over, down, let go. The empty machine waits over the place beforehand: the terminal knows what comes. */
const carry = (w, p, q, pts) => leg(w.reach ?? 0, w.y) + w.hold + leg(w.lift, w.y) + (pts ? along(pts, w) : both(p, q, w)) + leg(w.lift, w.y) + w.off;

/** The room at its best, with a bridge of its own: it drives up to the work (models.mjs). */
function roomTasks() { const of = (...w) => LOGS.room.filter((x) => w.includes(x.what)).reduce((s, x) => s + x.end - x.t, 0); return {А: of('отцепилась от горловины', 'корабль на поле'), Б: of('к плите', '«Сурок» с плиты к рампе'), В: of('к верстаку', 'модуль на верстак'), Г: of('ящики к рампе', 'ящики, вторая и третья ходка', 'ящики, четвёртая ходка')}; }
export const TASKS = {
  top: {А: push + carry(W.top.heavy, P.table, P.field), Б: carry(W.top.light, P.plate, P.ramp, P.way), В: carry(W.top.light, P.pod, P.bench), Г: carry(W.top.light, P.plate, P.ramp, P.way)},
  side: {А: null, Б: null, В: null, Г: null},                              // the arms end 14 m from a wall: the ship on the field is beyond them
  floor: {А: push + W.floor.hold + W.floor.turn + leg(P.field[0] - P.table[0], W.floor.shuttle) + W.floor.turn + leg(P.field[1] - P.table[1], W.floor.shuttle) + W.floor.off, Б: null, В: null, Г: null},
  room: roomTasks(),
};
const tray = W.floor.hold + leg(P.plate[1] + 81.5, W.floor.shuttle) + W.floor.turn + leg(P.plate[0] - P.ramp[0], W.floor.shuttle) + W.floor.off; TASKS.floor.Б = TASKS.floor.Г = tray;
const LIMIT = {А: 120, Б: 60, В: 120, Г: 90};

// ----- what each reaches, closes and cuts
export const REACH = {
  top: ((X1 - X0 - 6) * (Z1 - Z0 - 5)) / floor, side: 2 * W.side.arm * (X1 - X0) / floor,
  floor: ((X1 - X0 - 12) * PALLET.l + 5 * PALLET.w * 12 + 2 * PALLET.w * 14) / floor, room: (Math.floor((X1 - X0) / W.room.box[0]) * W.room.box[0] * W.room.box[1]) / floor,
};
const pad = (w, l) => (w + 2 * M.margin) * (l + 2 * M.margin) / floor;
export const SHUT = {top: pad(PALLET.w, PALLET.l), side: pad(6, 6), floor: pad(PALLET.w, PALLET.l), room: pad(W.room.box[0], W.room.box[1])};
const lines = 2 * (X1 - X0 - 12) + 2 * 5 * 21 + 4 * 14 + 2 * 28 + 2 * 14; export const CUT = {top: 0, side: 0, floor: lines * W.floor.slot / floor, room: 2 * (X1 - X0) * 0.4 / floor};
const says = (k) => Object.entries(TASKS[k]).map(([n, t]) => `${n} ${t == null ? '—' : Math.round(t)}`).join(' ');
for (const k of Object.keys(TASKS)) { const all = Object.values(TASKS[k]).filter((t) => t != null).length; out.push([true, `СЦЕНА ${W[k].name}: ${says(k)}; дел ${all} из 4, достаёт ${Math.round(REACH[k] * 100)} %, закрывает ${(SHUT[k] * 100).toFixed(1)} %, режет пол ${(CUT[k] * 100).toFixed(1)} %`]); }
const T = TASKS.top;
say('З1', Object.values(T).every((t) => t != null), `сверху сделаны все четыре дела; комната тоже может, но задевает в зале ${Object.keys(RES.room.met).length} вещей и мест`); say('З2', REACH.top >= 0.8, `достаёт до ${Math.round(REACH.top * 100)} % пола`);
say('З3', Object.entries(LIMIT).every(([k, l]) => T[k] <= l), Object.entries(LIMIT).map(([k, l]) => `${k} ${Math.round(T[k])} из ${l} с`).join(', ')); say('З5', SHUT.top <= 0.1, `${(SHUT.top * 100).toFixed(1)} % под «Кречетом»`); say('З6', CUT.top <= 0.01, 'щелей и рельсов в полу нет');

// ----- the way of a load as a strip on the floor, against people and ships
const strip = (p, q, w, l) => [Math.min(p[0], q[0]) - w / 2, Math.min(p[1], q[1]) - l / 2, Math.max(p[0], q[0]) + w / 2, Math.max(p[1], q[1]) + l / 2], hit = (a, b) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];
// A load goes first along x over the free lane, then along z: two strips, not the box between two corners.
const route = (p, q, w, l, first = 'x') => { const m = first === 'x' ? [q[0], p[1]] : [p[0], q[1]]; return [strip(p, m, w, l), strip(m, q, w, l)]; };
export const ROUTES = {'А': route(P.table, P.field, PALLET.w, PALLET.l), 'Б': P.way.slice(1).map((q, i) => strip(P.way[i], q, 2.6, 4.6)), 'В': route(P.pod, [P.bench[0], -89.4], 2, 3.4, 'z'), 'Г': P.way.slice(1).map((q, i) => strip(P.way[i], q, 2.6, 2.6))};
const bad = []; for (const [k, r] of Object.entries(ROUTES)) for (const s of r) { for (const q of PEOPLE) if (hit(s, q.box)) bad.push(`${k} над «${q.name}»`); for (const [i, b] of P.berths.entries()) if (hit(s, [b[0] - PALLET.w / 2, b[1] - PALLET.l / 2, b[0] + PALLET.w / 2, b[1] + PALLET.l / 2])) bad.push(`${k} над С${i + 1}`); for (const t of HALL.things) if (hit(s, [t.box[0], t.box[2], t.box[3], t.box[5]]) && t.box[4] > 0.6) bad.push(`${k} задевает ${t.type}`); }
say('З4', !bad.length, bad.length ? [...new Set(bad)].join(', ') : 'пути четырёх дел не задевают ни людей, ни стоянок, ни вещей в зале');

// Found on the drawing, after the first run: the pockets of a pallet must clear the neighbour on the next berth, the hull in front of the mast and the walls.
const q = M.heavy.masts, pitch = Math.min(...P.berths.slice(1).map((b, i) => Math.abs(b[0] - P.berths[i][0]))), side = pitch - 2 * Math.max(PALLET.w / 2, q.x + q.pocket), ends = P.berths[0][1] + q.z + q.pocket, hull = q.z - 0.53 - 9; say('З4а', side >= 0.5 && ends <= -38.5 && hull >= 0.3, `(добавлен после прогона) между паллетами на стоянках ${side.toFixed(1)} м, до стены ворот ${(-38 - ends).toFixed(1)} м, от мачты до носа и кормы ${hull.toFixed(2)} м`);

// ----- height, power, the small cell, two bridges
const top = M.rail.y + M.rail.h + M.heavy.girder, low = M.rail.y - M.heavy.retracted; say('З8', HALL.pipes - top >= 0.5 && low - HALL.shelf[4] - 0.6 >= 0.5, `над мостом до труб ${(HALL.pipes - top).toFixed(1)} м, сложенные мачты на ${low.toFixed(1)} м, крыша угла ${HALL.shelf[4]}`);
const load = MASS.ship + MASS.pallet, energy = (load + 8) * 9.81 * W.top.heavy.lift / 1000, move = (load + M.heavy.own) * W.top.heavy.x.v ** 2 / 2 / 1000, slow = (W.top.heavy.lift + W.top.light.lift) / 0.02;
say('З7', slow <= 300 && M.battery > 3 * (energy + move), `тормоза держат без тока; руками до пола ${Math.round(slow)} с; рейс берёт ${(energy + move).toFixed(1)} МДж, в запасе моста ${M.battery}`);
const ship = 6.9 + PALLET.h, room = CELL.rail - CELL.mast - CELL.girder; say('З9', CELL.h - CELL.rail - 0.6 >= 0.5 && room - ship >= 0.5 && CELL.w >= 19 + 1, `рельс на ${CELL.rail} м под потолком ${CELL.h}; над «Кречетом» (${ship.toFixed(1)} м) остаётся ${(room - ship).toFixed(1)} м; мост ${CELL.cap} т снимает модуль ${MASS.module} т`);
const v = W.top.light.x.v + W.top.heavy.x.v, soft = W.top.light.x.v ** 2 / 2 / W.top.light.x.a + W.top.heavy.x.v ** 2 / 2 / W.top.heavy.x.a, hard = (W.top.light.x.v ** 2 + W.top.heavy.x.v ** 2) / 2 / M.hard, [a, b, c, d] = M.gaps;
say('З10', a > b && b >= soft && c - hard >= d, `навстречу ${v} м/с: обычный тормоз ${soft.toFixed(1)} м из ${b}, аварийный ${hard.toFixed(1)} из ${c}`);
const empty = MARKS.filter((m) => !PARTS[m.part] || !m.when || !m.who || !m.does || !m.from || m.h < m.read / 200); say('Рз', !empty.length, `${MARKS.length} меток по правилам листа 13${empty.length ? ', плохие: ' + empty.map((m) => m.id).join(', ') : ''}`);
if (process.argv[1]?.endsWith('check.mjs')) { console.log(out.map((x) => x[1]).join('\n')); process.exitCode = out.some((x) => !x[0]) ? 1 : 0; }
