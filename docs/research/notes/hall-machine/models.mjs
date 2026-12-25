// Two machines through one shift, second by second: the room that rides in its rectangle and the bridges inside a hall that stands (README.md, Д1…Д6): node models.mjs
import {writeFileSync} from 'node:fs';
import {HALL, MACHINE as M, MASS, PALLET, PEOPLE, PLACE as P, PUSH, WAYS as W} from './plan.mjs';

const leg = (l, {v, a}) => (l = Math.abs(l), l < v * v / a ? 2 * Math.sqrt(l / a) : l / v + v / a), g = 9.81, MU = 0.006;
const floor = (HALL.x[1] - HALL.x[0]) * (HALL.z[1] - HALL.z[0]), hit = (a, b) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3], around = ([x, z], w, l, m = 0) => [x - w / 2 - m, z - l / 2 - m, x + w / 2 + m, z + l / 2 + m];
// The room at its best: its own bridge of 4 t inside, so it brings the ship to the work. Stations: the middle of the room.
export const ROOM = {box: W.room.box, own: 120, bridge: 9, move: W.room.move, inner: {x: {v: 1.2, a: 0.6}, z: {v: 1.5, a: 0.6}, y: {v: 1, a: 0.8}, hold: 3, off: 2, lift: 1.5, reach: 5}, dock: 8, at: {gate: P.room, field: [59, -68], bench: [63.6, -80.3], plate: [71.9, -69.4]}, rover: 9};

function run(name) {
  const log = [], say = (what, who, from, to, s, more = {}) => { const t = log.at(-1)?.end ?? 0; log.push({what, who, from, to, t, end: t + s, ...more}); };
  if (name === 'room') {
    const mass = ROOM.own + ROOM.bridge + MASS.ship + MASS.pallet, [w, l] = ROOM.box; let at = ROOM.at.gate;
    // Its rails cross: along the hall first, then across, as any thing on two pairs of rails.
    const go = (to, what) => { const mid = [to[0], at[1]]; for (const [p, q] of [[at, mid], [mid, to]]) { const d = Math.hypot(q[0] - p[0], q[1] - p[1]); if (d > 0.2) say(what, 'комната', p, q, leg(d, ROOM.move) + 2, {mass, v: ROOM.move.v, a: ROOM.move.a, d, w, l, ship: true}); } at = to; };
    const inner = (what, p, q, m) => say(what, 'мост в комнате', p, q, leg(5, ROOM.inner.y) + ROOM.inner.hold + leg(1.5, ROOM.inner.y) * 2 + Math.max(leg(q[0] - p[0], ROOM.inner.x), leg(q[1] - p[1], ROOM.inner.z)) + ROOM.inner.off, {mass: m + 3, v: 1.5, a: 0.6, d: Math.hypot(q[0] - p[0], q[1] - p[1]), w: 2.6, l: 3, inside: true, up: m});
    say('отцепилась от горловины', 'комната', at, at, ROOM.dock); go(ROOM.at.field, 'корабль на поле'); go(ROOM.at.bench, 'к верстаку'); inner('модуль на верстак', [67.2, -77], [63.6, -92], MASS.module); go(ROOM.at.plate, 'к плите');
    say('«Сурок» с плиты к рампе', 'своим ходом', P.plate, [71.9, -82.5], ROOM.rover, {mass: MASS.rover, v: 2, a: 1, d: 22, w: 2.4, l: 4}); inner('ящики к рампе', [80, -69], [73.5, -82], MASS.crate * 8 / 2.5); inner('ящики, вторая и третья ходка', [80, -69], [73.5, -82], MASS.crate * 8 / 2.5); inner('ящики, четвёртая ходка', [80, -69], [73.5, -82], MASS.crate * 2);
    go(ROOM.at.bench, 'снова к верстаку'); inner('модуль на место', [63.6, -92], [67.2, -77], MASS.module); go(ROOM.at.gate, 'к воротам'); say('сцепилась с горловиной', 'комната', at, at, ROOM.dock);
  } else {
    const h = W.top.heavy, t = W.top.light, heavy = (what, p, q) => { const mid = [q[0], p[1]], first = Math.abs(p[1] + 81.5) < 0.1; const pts = first ? [p, mid, q] : [p, [p[0], q[1]], q]; say('мачты берут паллету', 'тяжёлый мост', p, p, leg(h.reach, h.y) + h.hold + leg(h.lift, h.y), {mass: M.heavy.own, v: 0, a: 0, d: 0, w: PALLET.w, l: PALLET.l, up: MASS.ship + MASS.pallet, ship: true}); for (let i = 0; i < 2; i++) { const d = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]); if (d > 0.2) say(what, 'тяжёлый мост', pts[i], pts[i + 1], leg(d, pts[i][1] === pts[i + 1][1] ? h.x : h.z), {mass: M.heavy.own + MASS.ship + MASS.pallet, v: h.x.v, a: h.x.a, d, w: PALLET.w, l: PALLET.l, ship: true}); } say('паллета на замках', 'тяжёлый мост', q, q, leg(h.lift, h.y) + h.off, {mass: 0, v: 0, a: 0, d: 0, w: PALLET.w, l: PALLET.l, ship: true}); };
    const light = (what, p, q, m, big = [2.6, 4.6], way) => { const pts = way ?? (Math.abs(p[0] - q[0]) < 2 ? [p, q] : [p, [p[0], q[1]], q]); say(`берёт: ${what}`, 'лёгкий мост', p, p, leg(t.reach, t.y) + t.hold + leg(t.lift, t.y), {mass: M.light.own, v: 0, a: 0, d: 0, w: big[0], l: big[1], up: m}); for (let i = 0; i + 1 < pts.length; i++) { const d = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]); say(what, 'лёгкий мост', pts[i], pts[i + 1], leg(d, t.x), {mass: M.light.own + m, v: t.x.v, a: t.x.a, d, w: big[0], l: big[1]}); } say(`ставит: ${what}`, 'лёгкий мост', q, q, leg(t.lift, t.y) + t.off, {mass: 0, v: 0, a: 0, d: 0, w: big[0], l: big[1]}); };
    const push = (p, q) => say('толкатель катит паллету', 'толкатель', p, q, leg(q[1] - p[1], PUSH), {mass: MASS.ship + MASS.pallet, v: PUSH.v, a: PUSH.a, d: Math.abs(q[1] - p[1]), w: PALLET.w, l: PALLET.l, ship: true});
    push(P.room, P.table); heavy('корабль на поле', P.table, P.field); light('модуль на верстак', P.pod, [63.6, -89.4], MASS.module, [2, 3]); light('«Сурок» на лотке к рампе', P.plate, P.ramp, MASS.rover + MASS.tray, [2.6, 4.6], P.way); light('восемь ящиков к рампе', P.plate, [62.4, -85.4], MASS.crate * 8, [2.6, 2.6], [...P.way.slice(0, 4), [62.4, -85.4]]); light('модуль на место', [63.6, -89.4], P.pod, MASS.module, [2, 3]); heavy('корабль к комнате', P.field, P.table); push(P.table, P.room);
  }
  return log;
}
export const LOGS = {room: run('room'), top: run('top')};
export function sum(log) {
  const time = log.at(-1).end, moves = log.filter((x) => x.d > 0); let power = 0, energy = 0, shut = 0; const met = {};
  for (const x of log) {
    if (x.d) { const top = Math.min(x.v, Math.sqrt(x.d * x.a)); power = Math.max(power, (x.mass * x.a + x.mass * g * MU) * top); energy += x.mass * top * top / 2 / 1000 + x.mass * g * MU * x.d / 1000; } if (x.up) { power = Math.max(power, x.up * g * 0.4); energy += x.up * g * 1 / 1000; }
    if (x.w && x.from) { const a = around(x.from, x.w, x.l, M.margin), b = around(x.to, x.w, x.l, M.margin); shut = Math.max(shut, x.inside ? 0 : (x.w + 2 * M.margin) * (x.l + 2 * M.margin) / floor); if (x.inside) continue;
      const s = [Math.min(a[0], b[0]) + M.margin, Math.min(a[1], b[1]) + M.margin, Math.max(a[2], b[2]) - M.margin, Math.max(a[3], b[3]) - M.margin]; const low = x.who === 'лёгкий мост';
      for (const t of HALL.things) if (hit(s, [t.box[0], t.box[2], t.box[3], t.box[5]]) && !(low && t.box[4] < 1.4)) (met[`${t.type} x ${Math.round(t.box[0])}`] ??= new Set()).add(x.what); for (const q of PEOPLE) if (hit(s, q.box)) (met[q.name] ??= new Set()).add(x.what); } }
  // A trip of the ship ends where other work begins; the pause while the masts take hold is not a new trip.
  const ship = log.filter((x) => x.ship && x.d > 0); let trips = 0, rest = true; for (const x of log) { if (x.ship && x.d > 0) { if (rest) trips++; rest = false; } else if (!x.ship && x.d > 0) rest = true; }
  return {time, power, energy, shut, met, trips, shipTime: ship.reduce((s, x) => s + x.end - x.t, 0), steps: log.length};
}
const min = (s) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;
export const RES = {room: sum(LOGS.room), top: sum(LOGS.top)};
if (process.argv[1]?.endsWith('models.mjs')) {
  for (const [k, n] of [['room', 'ЕЗДИТ КОМНАТА'], ['top', 'ЗАЛ СТОИТ, ВНУТРИ МОСТЫ']]) {
    const r = RES[k], met = Object.entries(r.met).map(([a, s]) => a), y = (b) => (b ? 'да ' : 'НЕТ'); console.log(`== ${n}: ${r.steps} шагов`);
    console.log(`${y(r.time <= 600)}  Д1  смена ${min(r.time)}, корабль в пути ${min(r.shipTime)}`); console.log(`${y(!met.length)}  Д2  встреч ${met.length}${met.length ? ': ' + met.join(', ') : ''}`); console.log(`${y(r.shut <= 0.1)}  Д3  закрыто до ${(r.shut * 100).toFixed(1)} % пола`);
    console.log(`${y(r.power <= 1000)}  Д4  до ${Math.round(r.power)} кВт, за смену ${r.energy.toFixed(1)} МДж`); const work = met.some((m) => /мастер|workbench|cabinets|rack|table/.test(m)); console.log(`${y(!work)}  Д5  мастерская и плита ${work ? 'закрыты, пока комната стоит у них' : 'открыты всю смену'}`); console.log(`${y(r.trips <= 2)}  Д6  корабль трогается ${r.trips} раз`);
  }
  writeFileSync(new URL('./models.json', import.meta.url), JSON.stringify({room: LOGS.room, top: LOGS.top}, null, 1) + '\n');
}
