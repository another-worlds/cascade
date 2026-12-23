// From the day's work to the plan of a hangar: a pure function, no drawing.
// Read by Blender (through drawing.json) and by the page, so the scene, the
// paint on the floor and the drawing over it are one thing seen three times.
//
//   solve()            the stations stand where their work costs the fewest steps
//   cost(placing)      what a placing costs: metres walked in one service of a ship
//   drawing(placing)   zones, lines, dimensions, flows for that placing
//
// Frame: x across (axes 1–9), z from the back wall to the gate (axes А–Ж), y up,
// metres. The ship stands with its nose to the gate, its centre at (0, 18).
import {N} from './norms.mjs';

export const STEP = 6;                       // the structural module, N.module
export const HALL = {x0: -24, x1: 24, z0: 0, z1: 36, h: 14.4};
export const GATE = {x0: -12, x1: 12, h: 10.5};
export const BELT = 8;                       // depth of the service belt round the hall
export const NICHE_H = 4.2;
export const LETTERS = 'АБВГДЕЖ';

/** The ship's own drawing: where it is served (src/ship.mjs, turned nose to the gate). */
export const SHIP = {
  at: [0, 18], half: [5, 9], height: 7,
  gear: [[-3.5, 12.5], [3.5, 12.5], [-3.5, 23.5], [3.5, 23.5]],
  fans: [[-3.6, 14.8], [3.6, 14.8], [-3.6, 21.4], [3.6, 21.4]],
  engines: [[-3.6, 9.4], [3.6, 9.4]],
  points: {
    stair: {at: [0, 26.3], out: [0, 1], y: 0, name: 'трап'},
    cargo: {at: [0, 9.15], out: [0, -1], y: 1.0, name: 'грузовой люк', w: 2.9},
    hatch: {at: [-4.6, 17], out: [-1, 0], y: 3.5, name: 'сервисный люк'},
    fill: {at: [4.6, 14], out: [1, 0], y: 2.2, name: 'заправка'},
    power: {at: [4.2, 24], out: [1, 0], y: 1.6, name: 'питание с пола'},
  },
};

/** Where a station can stand: niches of the belt and the walls beside the gate. `mid`: its mouth on the hall's wall. */
export const SLOTS = {
  W1: {side: '-x', a: 0, b: 12}, W2: {side: '-x', a: 12, b: 24}, W3: {side: '-x', a: 24, b: 36},
  N1: {side: '-z', a: -24, b: -12}, N2: {side: '-z', a: -6, b: 6}, N3: {side: '-z', a: 12, b: 24},
  E1: {side: '+x', a: 0, b: 12}, E2: {side: '+x', a: 12, b: 24}, E3: {side: '+x', a: 24, b: 36},
};
for (const s of Object.values(SLOTS)) {
  const m = (s.a + s.b) / 2;
  s.mid = s.side === '-x' ? [HALL.x0, m] : s.side === '+x' ? [HALL.x1, m] : [m, HALL.z0];
}

/**
 * The stations one service of the ship needs, and the trips between them and
 * the ship (there and back count as two): what is carried, how many times.
 */
export const STATIONS = {
  repair: {name: 'РЕМОНТ УЗЛОВ', code: 'Р'},
  store: {name: 'СКЛАД УЗЛОВ', code: 'С'},
  lift: {name: 'ГРУЗОВОЙ ЛИФТ', code: 'Г'},
  fluids: {name: 'ЖИДКОСТИ', code: 'Ж', hazard: true},
  power: {name: 'ПИТАНИЕ', code: 'П'},
  crew: {name: 'ЭКИПАЖ', code: 'Э'},
  gear: {name: 'ТЕХНИКА', code: 'Т'},
  waste: {name: 'ОТХОДЫ', code: 'О'},
};
export const TRIPS = [
  // from, to, trips in one service, kind, what
  ['hatch', 'repair', 8, 'unit', 'узел на тележке и механик с инструментом'],
  ['repair', 'store', 6, 'unit', 'запчасти и готовые узлы'],
  ['cargo', 'lift', 12, 'cargo', '6 контейнеров выгрузить, 6 погрузить'],
  ['store', 'lift', 2, 'cargo', 'узлы со склада порта'],
  ['fill', 'fluids', 6, 'fluid', 'три шланга: топливо, кислород, охлаждение'],
  ['power', 'power', 4, 'power', 'кабель питания с пола'],
  ['stair', 'crew', 10, 'people', 'экипаж, осмотр, приёмка'],
  ['hatch', 'gear', 4, 'gear', 'платформа к люку и обратно'],
  ['stair', 'gear', 2, 'gear', 'тягач к носу'],
  ['repair', 'waste', 2, 'waste', 'списанные детали'],
  ['lift', 'waste', 1, 'waste', 'отходы вниз'],
];
/** Who may not stand side by side (Muther's X): the pair and what a neighbour costs, in metres. */
export const APART = [['fluids', 'repair'], ['fluids', 'crew'], ['fluids', 'power'], ['waste', 'crew']];

// ---------- the way on foot: round the red line, never under the ship ----------

/** Nothing but the service in hand stands inside: the ship and N.red round it. */
export const RED = {x0: -SHIP.half[0] - N.red.v, x1: SHIP.half[0] + N.red.v, z0: SHIP.at[1] - SHIP.half[1] - N.red.v, z1: SHIP.at[1] + SHIP.half[1] + N.red.v};

const outOf = (p) => {
  const q = SHIP.points[p];
  // From the ship's side straight out to the red line.
  return q.out[0] ? [q.out[0] > 0 ? RED.x1 : RED.x0, q.at[1]] : [q.at[0], q.out[1] > 0 ? RED.z1 : RED.z0];
};
const L1 = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]);
/** The shortest way of straight legs from a to b that keeps out of the red line: its corner points. */
export function way(a, b) {
  const R = RED, inside = (p) => p[0] > R.x0 + 1e-6 && p[0] < R.x1 - 1e-6 && p[1] > R.z0 + 1e-6 && p[1] < R.z1 - 1e-6;
  const cuts = (p, q) => {
    // An axis-parallel leg through the box?
    const [x0, x1] = [Math.min(p[0], q[0]), Math.max(p[0], q[0])], [z0, z1] = [Math.min(p[1], q[1]), Math.max(p[1], q[1])];
    return x1 > R.x0 + 1e-6 && x0 < R.x1 - 1e-6 && z1 > R.z0 + 1e-6 && z0 < R.z1 - 1e-6;
  };
  const C = [[R.x0, R.z0], [R.x1, R.z0], [R.x1, R.z1], [R.x0, R.z1]];
  const legs = (p, q) => [[[q[0], p[1]]], [[p[0], q[1]]]].map((m) => [p, ...m, q]).filter((w) => !w.some((v) => inside(v)) && w.every((v, i) => !i || !cuts(w[i - 1], v)));
  const best = [];
  const add = (w) => best.push([w.slice(1).reduce((s, v, i) => s + L1(w[i], v), 0), w]);
  for (const w of legs(a, b)) add(w);
  for (const c of C) for (const u of legs(a, c)) {
    for (const v of legs(c, b)) add([...u, ...v.slice(1)]);
    for (const d of C) if (d !== c) for (const m of legs(c, d)) for (const v of legs(d, b)) add([...u, ...m.slice(1), ...v.slice(1)]);
  }
  best.sort((p, q) => p[0] - q[0]);
  const w = best[0][1].filter((v, i, l) => !i || L1(v, l[i - 1]) > 1e-6);
  // Drop the points in the middle of a straight leg.
  return w.filter((v, i) => !i || i === w.length - 1 || !((v[0] === w[i - 1][0] && v[0] === w[i + 1][0]) || (v[1] === w[i - 1][1] && v[1] === w[i + 1][1])));
}
const lengthOf = (w) => w.slice(1).reduce((s, v, i) => s + L1(w[i], v), 0);

const memo = new Map();
const between = (a, b) => { const k = a.join() + '|' + b.join(); if (!memo.has(k)) memo.set(k, lengthOf(way(a, b))); return memo.get(k); };
const placeOf = (id, at) => (SHIP.points[id] ? outOf(id) : SLOTS[at[id]].mid);

const NEXT = {W1: ['N1', 'W2'], W2: ['W1', 'W3'], W3: ['W2'], N1: ['W1'], N2: [], N3: ['E1'], E1: ['N3', 'E2'], E2: ['E1', 'E3'], E3: ['E2']};

/** What a placing costs: metres walked in one service, by kind, and the forbidden neighbours. */
export function cost(at) {
  const by = {};
  let metres = 0;
  for (const [a, b, n, kind] of TRIPS) {
    // «power» is a point of the ship and a station: the trip goes from the first to the second.
    const p = outOf2(a, at), q = b === 'power' || !SHIP.points[b] ? SLOTS[at[b]].mid : outOf(b);
    const m = between(p, q) * n;
    metres += m; by[kind] = (by[kind] ?? 0) + m;
  }
  const bad = APART.filter(([a, b]) => at[a] === at[b] || NEXT[at[a]].includes(at[b]));
  return {metres: Math.round(metres), by: Object.fromEntries(Object.entries(by).map(([k, v]) => [k, Math.round(v)])), bad, score: metres + bad.length * 400};
}
function outOf2(id, at) { return SHIP.points[id] ? outOf(id) : SLOTS[at[id]].mid; }

/** Every placing of the stations over the slots: the cheapest one, how many were looked at, how bad the worst and the middle ones are. */
export function solve() {
  const ids = Object.keys(STATIONS), slots = Object.keys(SLOTS), at = {}, used = new Set();
  let best = null, n = 0;
  const all = [];
  (function put(i) {
    if (i === ids.length) {
      const c = cost(at);
      n++; all.push(c.score);
      if (!best || c.score < best.score) best = {...c, at: {...at}};
      return;
    }
    for (const s of slots) if (!used.has(s)) { used.add(s); at[ids[i]] = s; put(i + 1); used.delete(s); }
  })(0);
  all.sort((a, b) => a - b);
  return {...best, looked: n, median: Math.round(all[n >> 1]), worst: Math.round(all[n - 1])};
}

/**
 * The placing of the game's own hangar (models/bay.json), read station by
 * station from where its things stand: the bench in the left back corner, the
 * freight lift in the middle of the right wall, the tanks at the back wall and
 * on the right, the door of the people at the back left, the rack on the left.
 */
export const BY_EYE = {repair: 'W1', store: 'W3', lift: 'E2', fluids: 'E3', power: 'N3', crew: 'N1', gear: 'W2', waste: 'E1'};

/** The drawing of a placing: what the page draws over the scene, and the paint that lies on the floor. */
export function drawing(at) {
  const zones = [], lines = [], dims = [], flows = [];
  const {x0, x1, z0, z1} = RED;
  zones.push({id: 'red', kind: 'red', rect: [x0, z0, x1, z1], name: 'КРАСНАЯ ЛИНИЯ', why: ['red']});
  const w = N.people.v;
  // The ring of the people's way, outside the red line and the works.
  const P = {x0: x0 - N.zone.v - w, x1: x1 + N.zone.v + w, z0: Math.max(z0 - 1.0 - w, 0.6), z1: Math.min(z1 + 1.0 + w, 35.4)};
  zones.push({id: 'ring', kind: 'people', ring: [P, w], name: 'ПРОХОД', why: ['people']});
  for (const [a, b, n, kind, what] of TRIPS) {
    const p = outOf2(a, at), q = b === 'power' || !SHIP.points[b] ? SLOTS[at[b]].mid : outOf(b);
    const pts = way(p, q);
    flows.push({from: a, to: b, n, kind, what, pts: SHIP.points[a] ? [SHIP.points[a].at, ...pts] : pts, metres: Math.round(lengthOf(pts))});
  }
  dims.push({a: [HALL.x0, 34.6], b: [HALL.x1, 34.6], text: '48 000', why: 'module'}, {a: [22.8, 0], b: [22.8, 36], text: '36 000', why: 'module'});
  dims.push({a: [SHIP.half[0], 7.4], b: [x1, 7.4], text: `${N.red.v * 1000}`, why: 'red'});
  dims.push({a: [-SHIP.half[0], 7.4], b: [x0, 7.4], text: `${N.red.v * 1000}`, why: 'red'});
  return {at, zones, lines, dims, flows, walk: P};
}
