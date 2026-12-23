// The hangar built from its plan: the shell on the grid of axes, a niche for
// every station the solver placed, the light over the places of work.
import {N} from './norms.mjs';
import {HALL, GATE, BELT, NICHE_H, SHIP, SLOTS, STATIONS, RED, LETTERS} from './hangar.mjs';
import {Solids} from './solids.mjs';
import {INK, words, arrow, axis, keepClear, zone, plate, tag, flowTag} from './pen.mjs';
import {shop, rack, block, WALL} from './shop.mjs';
import {Paint, near} from './paint.mjs';

/** The frame of a slot: t to the right of a person who looks into it, d from its back wall. */
export function frameOf(S, slot) {
  const {side, a, b} = SLOTS[slot];
  return side === '-x' ? S.frame({o: [HALL.x0 - BELT, b], u: [0, -1], n: [1, 0]}) : side === '+x' ? S.frame({o: [HALL.x1 + BELT, a], u: [0, 1], n: [-1, 0]}) : S.frame({o: [a, HALL.z0 - BELT], u: [1, 0], n: [0, 1]});
}
/** Points where a person can stand, for the culling of what nobody sees. */
const grid = (x0, x1, z0, z1, step, ys) => { const out = [], nx = Math.max(1, Math.round((x1 - x0) / step)), nz = Math.max(1, Math.round((z1 - z0) / step)); for (let i = 0; i <= nx; i++) for (let j = 0; j <= nz; j++) for (const y of ys) out.push([x0 + (x1 - x0) * i / nx, y, z0 + (z1 - z0) * j / nz]); return out; };
const eyesOf = (F, step, ys) => { const a = F.p(0.8, 0, 1.0), b = F.p(11.2, 0, 7.8); return grid(Math.min(a[0], b[0]), Math.max(a[0], b[0]), Math.min(a[2], b[2]), Math.max(a[2], b[2]), step, ys); };

const SIDE = {
  '-x': {o: [HALL.x0, HALL.z1], u: [0, -1], n: [1, 0], L: 36}, '+x': {o: [HALL.x1, HALL.z0], u: [0, 1], n: [-1, 0], L: 36},
  '-z': {o: [HALL.x0, HALL.z0], u: [1, 0], n: [0, 1], L: 48}, '+z': {o: [HALL.x1, HALL.z1], u: [-1, 0], n: [0, -1], L: 48},
};

/** Paint of the stations' plates: a colour is a job, the rest is white. */
const PLATE = {repair: INK.white, store: INK.white, lift: INK.white, fluids: INK.yellow, power: INK.yellow, crew: '#7fe0a4', gear: INK.white, waste: INK.white};
const SUB = {repair: 'БЛОКИ ДО 125 КГ', store: 'ЗАПАС НА 3 СУТОК', lift: '4 Т · 6 КОНТЕЙНЕРОВ', fluids: 'ТОПЛИВО · КИСЛОРОД · ОХЛАЖДЕНИЕ', power: '400 В · 200 КВТ', crew: 'ПРИЁМКА · ДУШ · ВЫХОД В ГОРОД', gear: 'ТЯГАЧ · ПЛАТФОРМА · КОЗЛЫ', waste: 'СПИСАНО · ВЕТОШЬ · МАСЛО'};

function shell(S, at) {
  const w = S.world, {x0, x1, z0, z1, h} = HALL;
  // The floor: slabs of the grid with a dark joint on every axis, so the plan's module is under the feet.
  for (let i = 0; i < 8; i++) for (let j = 0; j < 6; j++) w.box(x0 + i * 6 + 0.006, x0 + i * 6 + 5.994, -0.4, 0, j * 6 + 0.006, j * 6 + 5.994, 'epoxy', 0);
  w.box(x0, x1, -0.42, -0.012, z0, z1, 'black', 0);
  // Upper walls over the niches, set back: a gallery runs on the niches' roof.
  const Y = 5.0, back = 1.5;
  for (const [s, q] of Object.entries(SIDE)) {
    const F = S.frame(q), gate = s === '+z', L = q.L, cut = gate ? [[0, 24 - GATE.x1], [24 - GATE.x0, L]] : [[0, L]];
    const D = gate ? 0 : back;
    for (const [a, b] of cut) {
      F.box(a, b, gate ? 0 : Y - 0.8, h + 1.4, -D - 1.4, -D - 0.5, 'dark', 0);
      const n = Math.round((b - a) / 6);
      for (let i = 0; i <= n; i++) { const t = a + (b - a) * i / n, e = gate && (i === 0 ? b === L && t === a : i === n && a === 0); F.box(t - 0.3, t + 0.3, gate ? 0 : Y, h, -D - 0.6, -D + (e ? 0.1 : 0.05), 'panel', 0.05); F.box(t - 0.2, t + 0.2, gate ? 0.6 : Y + 0.1, h, -D + 0.05, -D + 0.16, 'dark', 0.03); }
      for (let i = 0; i < n; i++) {
        const c = a + (b - a) * i / n + 0.32, e = a + (b - a) * (i + 1) / n - 0.32, m = (c + e) / 2, lo = gate ? 5.0 : Y;
        for (const [u, v] of [[c, m - 0.02], [m + 0.02, e]]) { F.box(u, v, lo + 0.05, lo + 2.35, -D - 0.6, -D - 0.3, 'panel', 0.04); F.box(u, v, lo + 3.3, lo + 6.1, -D - 0.6, -D - 0.36, 'panelw', 0.04); F.box(u, v, lo + 6.2, h, -D - 0.6, -D - 0.42, 'panel', 0.03); }
        // Between them the hall's own mains: air to breathe, heat, water, each on brackets.
        F.box(c, e, lo + 2.4, lo + 3.25, -D - 0.6, -D - 0.55, 'dark', 0);
        F.tube([c - 0.32, lo + 2.64, -D - 0.28], [e + 0.32, lo + 2.64, -D - 0.28], 0.13, 'steel', 18, {caps: false}); F.tube([c - 0.32, lo + 2.97, -D - 0.3], [e + 0.32, lo + 2.97, -D - 0.3], 0.07, 'pipe_wtr', 14, {caps: false}); F.tube([c - 0.32, lo + 3.16, -D - 0.32], [e + 0.32, lo + 3.16, -D - 0.32], 0.05, 'pipe_air', 12, {caps: false});
        F.box(m - 0.05, m + 0.05, lo + 2.42, lo + 3.26, -D - 0.5, -D - 0.12, 'dark', 0.01);
        if (!gate && !(s === '-z' && e > 15 && c < 33)) plant(F, m, lo, -D - 0.3, i);
      }
      // The air duct with a nozzle to every bay: it blows on the pad, where the fumes are.
      F.tube([a, 11.9, -D + 0.1], [b, 11.9, -D + 0.1], 0.42, 'steel', 30, {caps: false});
      for (let i = 0; i < n; i++) { const t = a + (b - a) * (i + 0.5) / n; F.tube([t - 0.05, 11.9, -D + 0.1], [t + 0.05, 11.9, -D + 0.1], 0.45, 'panel', 30); F.tube([t, 11.7, -D + 0.42], [t, 11.35, -D + 0.98], 0.24, 'panel', 22, {r2: 0.17, caps: false}); F.tube([t, 11.38, -D + 0.93], [t, 11.36, -D + 0.96], 0.16, 'black', 20); }
    }
    // A strip under the duct washes the wall: what hangs there is read from the floor.
    for (const [a, b] of cut) { F.box(a + 0.4, b - 0.4, 11.28, 11.38, -D + 0.3, -D + 0.42, 'dark', 0.01); F.box(a + 0.45, b - 0.45, 11.265, 11.28, -D + 0.32, -D + 0.4, 'day', 0); F.area((a + b) / 2, 11.25, -D + 0.36, [0, -1, -0.4], b - a - 1, 0.1, 0xffe2c0, (b - a) * 0.5); }
    if (gate) continue;
    // The gallery: a grate, a kick plate, rails at 1.1 m.
    F.box(0, L, Y - 0.05, Y, -D + 0.02, -0.02, 'grate', 0); F.box(0, L, Y - 0.26, Y - 0.04, -0.1, 0, 'dark', 0.02); F.box(0, L, Y, Y + 0.15, -0.05, -0.035, 'panel', 0);
    for (const y of [0.55, 1.1]) F.tube([0, Y + y, -0.05], [L, Y + y, -0.05], y > 1 ? 0.024 : 0.016, y > 1 ? 'mark_y' : 'steel', 10, {caps: false});
    for (let i = 0; i <= L / 1.5; i++) F.box(i * 1.5 - 0.02, i * 1.5 + 0.02, Y - 0.1, Y + 1.1, -0.07, -0.03, 'panel', 0.004);
    for (let i = 0; i < L / 3; i++) F.box(i * 3 + 0.9, i * 3 + 2.1, Y - 0.3, Y - 0.26, -0.3, -0.2, 'day', 0);
  }
  // Where the set-back walls meet: shafts for the mains, closed from the floor of the gallery to the roof.
  for (const s of [-1, 1]) { const a = Math.min(s * 24.7, s * 26.3), b = Math.max(s * 24.7, s * 26.3); w.box(a, b, 4.2, h + 1.4, -2.3, -0.7, 'panel', 0.06); w.box(a, b, 4.2, h + 1.4, 35.2, 37.4, 'panel', 0.06); w.box(s > 0 ? a - 0.03 : b - 0.02, s > 0 ? a + 0.02 : b + 0.03, 5.6, 7.6, -1.9, -1.1, 'dark', 0.01); }
  // Columns at the niches' ends, their feet guarded where trolleys turn; each says which axes meet in it.
  const cols = [];
  for (const z of [0, 12, 24, 36]) cols.push([x0, z, [1, 0]], [x1, z, [-1, 0]]);
  for (const x of [-12, -6, 6, 12]) cols.push([x, z0, [0, 1]]);
  for (const [x, z, n] of cols) {
    const F = S.frame({o: [x, z], u: [n[1], -n[0]], n}), end = z === 36;
    const a = end && x < 0 ? 0 : -0.4, b = end && x > 0 ? 0 : 0.4, c = end ? (x < 0 ? [0, 0.4] : [-0.4, 0]) : [-0.4, 0.4];
    F.box(c[0], c[1], 0, NICHE_H + 0.8, -0.8, 0.02, 'panel', 0.05); F.box(c[0] - 0.03, c[1] + 0.03, 0, 1.1, -0.83, 0.05, 'mark_y', 0.03);
    F.box(c[0] - 0.034, c[1] + 0.034, 0.42, 0.68, -0.834, 0.054, 'black', 0.03);
    const col = String(Math.round((x + 24) / 6) + 1), row = LETTERS[Math.round(z / 6)], m = (c[0] + c[1]) / 2;
    if (!end) { F.ink(m - 0.19, 2.5, 0.021, 0.34, 0.34, 'wall', axis(col), {ppm: 300}); F.ink(m + 0.19, 2.5, 0.021, 0.34, 0.34, 'wall', axis(row), {ppm: 300}); }
  }
  // The roof: trusses on every axis, the deck, the crane's rails on brackets.
  w.box(x0 - 2, x1 + 2, h, h + 0.4, z0 - 2, z1 + 0.6, 'panel', 0);
  for (let j = 0; j <= 6; j++) {
    const z = Math.min(z1 - 0.35, Math.max(0.0, j * 6)), lo = 12.75;
    w.box(x0 - 1, x1 + 1, lo, lo + 0.26, z - 0.14, z + 0.14, 'panel', 0.02); w.box(x0 - 1, x1 + 1, h - 0.3, h - 0.04, z - 0.14, z + 0.14, 'panel', 0.02);
    for (let i = 0; i < 24; i++) { const x = x0 + i * 2, up = i % 2; w.tube([x, up ? h - 0.17 : lo + 0.13, z], [x + 2, up ? lo + 0.13 : h - 0.17, z], 0.06, 'panel', 8, {caps: false}); }
  }
  for (let j = 0; j < 24; j++) if (j % 4) w.box(x0 - 1, x1 + 1, h - 0.14, h, j * 1.5 - 0.05, j * 1.5 + 0.05, 'dark', 0);
  // What runs under the roof runs to a place of work: water for the fire heads, air, nitrogen and cooling, a tray of cables.
  for (const x of [-20.4, -12.6, -4.6, 4.6, 12.6, 20.4]) {
    w.box(x - 0.28, x + 0.28, 13.02, 13.08, z0, z1, 'dark', 0); for (const e of [-0.28, 0.28]) w.box(x + e - 0.015, x + e + 0.015, 13.02, 13.2, z0, z1, 'dark', 0);
    w.tube([x + 0.5, 13.1, z0], [x + 0.5, 13.1, z1], 0.1, 'steel', 16, {caps: false}); w.tube([x + 0.76, 13.1, z0], [x + 0.76, 13.1, z1], 0.075, x < 0 ? 'pipe_air' : 'pipe_wtr', 14, {caps: false}); w.tube([x + 0.97, 13.1, z0], [x + 0.97, 13.1, z1], 0.06, 'pipe_n2', 12, {caps: false});
    w.tube([x - 0.55, 12.68, z0], [x - 0.55, 12.68, z1], 0.055, 'mark_r', 12, {caps: false}); for (let j = 0; j < 12; j++) w.tube([x - 0.55, 12.42, 1.5 + j * 3], [x - 0.55, 12.68, 1.5 + j * 3], 0.02, 'mark_r', 8, {r2: 0.03});
    for (let j = 0; j < 12; j++) w.box(x - 0.62, x + 1.06, 12.94, 12.99, 1.5 + j * 3 - 0.03, 1.5 + j * 3 + 0.03, 'panel', 0);
  }
  for (let i = 0; i <= 8; i++) w.box(x0 + i * 6 - 0.06, x0 + i * 6 + 0.06, h - 0.22, h, z0, z1, 'panel', 0);
  for (const s of [-1, 1]) {
    const x = s * 23.2; w.box(x - 0.17, x + 0.17, 10.0, 10.5, z0, z1, 'orange', 0.02); w.box(x - 0.05, x + 0.05, 10.5, 10.6, z0, z1, 'steel', 0);
    for (let j = 0; j <= 6; j++) { const z = Math.min(z1 - 0.3, Math.max(0.3, j * 6)); w.box(Math.min(x, s * 25.6), Math.max(x, s * 25.6), 9.55, 10.0, z - 0.16, z + 0.16, 'panel', 0.03); }
  }
  bridge(S, 31.2, 10.6);
  gateWall(S);
  northWall(S);
  // Light: dim over all, bright where the drawing has a place of work.
  for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) { const x = -20 + i * 8, z = 3 + j * 6; w.box(x - 0.7, x + 0.7, 12.5, 12.72, z - 0.32, z + 0.32, 'dark', 0.03); w.box(x - 0.6, x + 0.6, 12.48, 12.5, z - 0.22, z + 0.22, 'cold', 0); }
  w.area(0, 12.4, 18, [0, -1, 0], 42, 30, 0xdceaff, 84, 170);
  w.area(0, 12.2, 18, [0, 1, 0], 44, 32, 0xdceaff, 16, 178);
}

/** The gallery's machines, one to a bay: over every station the unit that gives it air, or the boards that give it power. */
function plant(F, m, y, d, i) {
  if (i % 2) {
    for (let k = 0; k < 4; k++) { const t = m - 1.9 + k * 0.96; F.box(t, t + 0.92, y + 0.1, y + 2.0, d, d + 0.42, k === 3 ? 'orange' : 'panelw', 0.02); F.box(t + 0.08, t + 0.84, y + 1.55, y + 1.75, d + 0.42, d + 0.426, 'black', 0); F.box(t + 0.14, t + 0.2, y + 1.62, y + 1.68, d + 0.426, d + 0.43, k === 2 ? 'mark_y' : 'green', 0); F.box(t + 0.76, t + 0.79, y + 0.9, y + 1.12, d + 0.42, d + 0.45, 'dark', 0.004); }
    F.box(m - 1.95, m + 2.0, y, y + 0.1, d, d + 0.38, 'dark', 0); F.box(m - 0.3, m + 0.3, y + 2.0, 11.4, d + 0.06, d + 0.14, 'dark', 0); for (const t of [-0.18, -0.06, 0.06, 0.18]) F.tube([m + t, y + 2.0, d + 0.17], [m + t, 11.4, d + 0.17], 0.035, t > 0.1 ? 'orange' : 'black', 8, {caps: false});
    return;
  }
  F.box(m - 1.7, m + 1.7, y + 0.18, y + 2.1, d, d + 0.62, 'panelw', 0.05); F.box(m - 1.72, m + 1.72, y + 0.05, y + 0.18, d + 0.02, d + 0.56, 'dark', 0);
  F.box(m - 1.5, m - 0.1, y + 0.45, y + 1.85, d + 0.6, d + 0.626, 'black', 0.01); for (let k = 0; k < 8; k++) F.box(m - 1.46, m - 0.14, y + 0.52 + k * 0.17, y + 0.58 + k * 0.17, d + 0.62, d + 0.66, 'steel', 0);
  F.tube([m + 0.8, y + 1.15, d + 0.58], [m + 0.8, y + 1.15, d + 0.7], 0.62, 'dark', 36); F.tube([m + 0.8, y + 1.15, d + 0.7], [m + 0.8, y + 1.15, d + 0.705], 0.54, 'black', 36); F.tube([m + 0.8, y + 1.15, d + 0.7], [m + 0.8, y + 1.15, d + 0.74], 0.13, 'orange', 20);
  for (const a of [0, 1, 2]) { const c = Math.cos(a * Math.PI / 3) * 0.58, q = Math.sin(a * Math.PI / 3) * 0.58; F.tube([m + 0.8 - c, y + 1.15 - q, d + 0.73], [m + 0.8 + c, y + 1.15 + q, d + 0.73], 0.012, 'steel', 6, {caps: false}); }
  F.tube([m - 0.8, y + 2.05, d + 0.3], [m - 0.8, 11.7, d + 0.3], 0.27, 'steel', 24, {caps: false}); for (const q of [2.15, 4.2, 6.2]) F.tube([m - 0.8, y + q, d + 0.3], [m - 0.8, y + q + 0.07, d + 0.3], 0.3, 'panel', 24);
}

/** The bridge crane, parked over the nose: everything that lifts is orange. */
function bridge(S, z, y) {
  const w = S.world;
  for (const a of [-0.75, 0.75]) { w.box(-23, 23, y + 0.1, y + 0.85, z + a - 0.16, z + a + 0.16, 'orange', 0.03); w.box(-23, 23, y + 0.85, y + 0.9, z + a - 0.22, z + a + 0.22, 'orange', 0.01); }
  for (const s of [-1, 1]) w.box(s * 23.2 - 0.3, s * 23.2 + 0.3, y, y + 0.5, z - 1.3, z + 1.3, 'dark', 0.05);
  w.box(7.2, 9.4, y + 0.9, y + 1.5, z - 1.0, z + 1.0, 'dark', 0.06); w.tube([7.5, y + 1.25, z], [9.1, y + 1.25, z], 0.3, 'orange', 26);
  for (const q of [-0.16, 0.16]) w.tube([8.3 + q, 7.7, z], [8.3 + q, y + 1.2, z], 0.018, 'steel', 6, {caps: false});
  w.box(8.0, 8.6, 7.25, 7.75, z - 0.2, z + 0.2, 'mark_y', 0.05); w.tube([8.3, 6.95, z], [8.3, 7.25, z], 0.06, 'steel', 12);
  const F = S.frame({o: [0, z + 0.91], u: [-1, 0], n: [0, 1]}); F.ink(0, y + 0.48, 0.0005, 3.2, 0.46, 'wall', tag('КРАН 1 · 8 Т', '#15171a', null, 0.3), {ppm: 160});
  const B = S.frame({o: [0, z - 0.91], u: [1, 0], n: [0, -1]}); B.ink(0, y + 0.48, 0.0005, 3.2, 0.46, [[-1, 0, 0], [0, 1, 0]], tag('КРАН 1 · 8 Т', '#15171a', null, 0.3), {ppm: 160});
}

function gateWall(S) {
  const F = S.frame(SIDE['+z']), a = 24 - GATE.x1, b = 24 - GATE.x0, H = GATE.h;
  // Posts with the leaf's guides, the folded leaf over the opening, the sill with its line.
  for (const [t, s] of [[a, -1], [b, 1]]) { F.box(Math.min(t, t + s * 0.9), Math.max(t, t + s * 0.9), 0, H + 0.6, -1.3, 0.3, 'dark', 0.05); F.box(Math.min(t - s * 0.02, t + s * 0.4), Math.max(t - s * 0.02, t + s * 0.4), 0, 2.4, 0.29, 0.31, 'hazard', 0); for (let i = 0; i < 4; i++) F.box(Math.min(t + s * 0.55, t + s * 0.68), Math.max(t + s * 0.55, t + s * 0.68), 2.9 + i * 1.9, 4.3 + i * 1.9, 0.29, 0.32, 'day', 0); }
  F.box(a - 0.9, b + 0.9, H, H + 0.6, -1.3, 0.3, 'dark', 0.05);
  for (let i = 0; i < 5; i++) F.box(a - 0.4, b + 0.4, H + 0.62 + i * 0.36, H + 0.94 + i * 0.36, -1.0 + (i % 2) * 0.12, -0.5 + (i % 2) * 0.12, 'panelw', 0.03);
  F.box(a - 0.9, b + 0.9, H + 2.45, HALL.h, -1.3, -0.2, 'dark', 0.03);
  F.box(a, b, -0.4, 0, -1.5, 0, 'epoxy', 0); F.box(a, b, 0, 0.003, -0.75, -0.55, 'mark_y', 0); F.box(a, b, 0.0, 0.003, -0.3, -0.1, 'mark_y', 0);
  // Lower walls beside the gate: a people's door on each side, the gate's own post with buttons and a lamp.
  for (const [c, e, door] of [[0, a - 0.9, 4.0], [b + 0.9, 48, 44.0]]) {
    const n = Math.max(1, Math.round((e - c) / 1.2));
    for (let i = 0; i < n; i++) { const u = c + (e - c) * i / n + 0.008, v = c + (e - c) * (i + 1) / n - 0.008; if (v > door - 0.7 && u < door + 0.7) continue; F.box(u, v, 0.12, 1.1, -0.5, -0.1, 'panel', 0.02); F.box(u, v, 1.14, 4.9, -0.5, -0.14, 'panelw', 0.02); }
    F.box(c, e, 0, 0.12, -0.5, -0.12, 'dark', 0);
    exit(F, door, -0.1, 'БАЛКОН ВОРОТ', true);
  }
  F.box(b + 1.3, b + 1.9, 0.9, 1.7, -0.12, 0.02, 'mark_y', 0.02); F.ink(b + 1.6, 1.55, 0.02, 0.5, 0.14, 'wall', tag('ВОРОТА', '#15171a'), {ppm: 400}); ['mark_g', 'panelw', 'mark_r'].forEach((m, i) => F.tube([b + 1.6, 1.38 - i * 0.14, 0.02], [b + 1.6, 1.38 - i * 0.14, 0.05], 0.045, m, 20));
}

/** A door: a way out in a green frame, or a door for the staff in a white one; its sign lit, the floor before it free. */
function exit(F, t, d, s, staff = false) {
  const w = N.exit.v, rim = staff ? 'mark_w' : 'mark_g';
  F.box(t - w / 2 - 0.12, t + w / 2 + 0.12, 0, 2.35, d - 0.4, d - 0.02, 'dark', 0.02); F.box(t - w / 2, t + w / 2, 0.02, 2.2, d - 0.06, d, 'panelw', 0.02);
  for (const e of [-1, 1]) F.box(t + e * (w / 2 + 0.06) - 0.05, t + e * (w / 2 + 0.06) + 0.05, 0, 2.3, d - 0.02, d + 0.05, rim, 0.01);
  F.box(t - w / 2 - 0.11, t + w / 2 + 0.11, 2.2, 2.3, d - 0.02, d + 0.05, rim, 0.01);
  F.box(t - 0.42, t - 0.36, 0.95, 1.15, d, d + 0.05, 'steel', 0.008); F.box(t - 0.25, t + 0.25, 1.35, 1.95, d - 0.01, d + 0.006, 'black', 0.01);
  F.box(t - 0.8, t + 0.8, 2.5, 2.86, d - 0.08, d + 0.04, 'dark', 0.02);
  F.ink(t, 2.68, d + 0.04, 1.54, 0.3, 'wall', (p, a, b) => { const c = staff ? '#e9e9e4' : '#e8fff2'; p.fill(0, 0, a, b, staff ? '#23282d' : '#0b5a33'); if (staff) p.circle(b * 0.75, b / 2, b * 0.3, b * 0.07, INK.red); else p.arrow(b * 0.75, b / 2, b * 1.0, b * 0.62, c, -Math.PI / 2); p.text(b * 1.45, b / 2, s, b * 0.42, {color: c, max: a - b * 1.6}); }, {ppm: 300, glow: staff ? 0.7 : 1.4});
  // As wide as the way that ends here, on the same axis.
  F.ink(t, 0, d + 0.75, staff ? w : N.people.v, 1.3, 'floor', keepClear(staff ? INK.white : INK.green, null, 0, staff ? 0.26 : 0.17), {ppm: 160, say: 'перед дверью'});
}

function northWall(S) {
  const F = S.frame(SIDE['-z']);
  // Two short walls between the niches: a way out in each, the fire main, first aid.
  for (const {id, t: m} of EXITS) {
    const a = m - 2.6, b = m + 2.6, s = `ВЫХОД ${id}`;
    F.box(a, b, -0.02, 4.4, -1.0, -0.3, 'dark', 0);
    for (let i = 0; i < 4; i++) { const u = a + (b - a) * i / 4 + 0.008, v = a + (b - a) * (i + 1) / 4 - 0.008; if (v > m - 0.75 && u < m + 0.75) { F.box(Math.max(u, i < 2 ? u : m + 0.74), Math.min(v, i < 2 ? m - 0.74 : v), 0.12, 4.2, -0.5, -0.02, 'panel', 0.02); continue; } F.box(u, v, 0.12, 1.1, -0.5, 0.0, 'panel', 0.02); F.box(u, v, 1.14, 4.2, -0.5, -0.03, 'panelw', 0.02); }
    F.box(m - 0.74, m + 0.74, 2.95, 4.2, -0.5, -0.03, 'panelw', 0.02); F.box(a, b, 0, 0.12, -0.5, -0.02, 'dark', 0);
    exit(F, m, 0.0, s);
    F.box(b - 1.0, b - 0.25, 0.75, 1.75, -0.02, 0.2, 'mark_r', 0.02); F.tube([b - 0.62, 1.25, 0.2], [b - 0.62, 1.25, 0.215], 0.3, 'panelw', 30); F.ink(b - 0.62, 2.0, -0.029, 0.7, 0.2, 'wall', tag('ПОЖ. КРАН', INK.red, null, 0.11), {ppm: 300});
    F.box(a + 0.3, a + 0.85, 1.1, 1.7, -0.02, 0.16, 'mark_g', 0.02); F.ink(a + 0.575, 1.4, 0.16, 0.4, 0.4, 'wall', (p, w, h) => { p.fill(w * 0.38, h * 0.1, w * 0.24, h * 0.8, INK.white); p.fill(w * 0.1, h * 0.38, w * 0.8, h * 0.24, INK.white); }, {ppm: 260});
  }
  // The master's room over the freight lift: the whole pad and the gate are in its window.
  F.box(16.2, 31.8, 5.0, 9.3, -2.4, -0.05, 'panel', 0.08); F.box(16.6, 31.4, 6.0, 8.5, -0.2, 0.0, 'dark', 0.03); F.box(16.8, 31.2, 6.15, 8.35, -0.02, 0.012, 'window', 0);
  for (let i = 0; i <= 6; i++) F.box(16.8 + i * 2.4 - 0.05, 16.8 + i * 2.4 + 0.05, 6.1, 8.4, -0.02, 0.08, 'dark', 0.01);
  F.box(15.9, 32.1, 9.2, 9.6, -2.4, 0.25, 'dark', 0.05); F.box(16.2, 31.8, 9.16, 9.2, 0.05, 0.15, 'day', 0); F.box(15.9, 32.1, 4.9, 5.2, -2.4, 0.15, 'dark', 0.05);
  F.ink(24, 9.4, 0.25, 5.4, 0.3, 'wall', words('ДИСПЕТЧЕР · АНГАР А1', 0.19), {ppm: 140, glow: 0.7});
}

/** The niche's shell, plain: for the stations that are not built to the end yet. */
function niche(S, F, mat = 'panel') {
  const W = 12, D = BELT, H = NICHE_H;
  F.box(0, W, -0.4, 0, 0, D, 'floor_shop', 0); F.box(0, W, H, H + 0.3, 0, D, 'dark', 0);
  for (let i = 0; i <= 4; i++) F.box(i * 3 - 0.1, i * 3 + 0.1, H - 0.26, H, 0, D, 'panel', 0.012);
  for (const [f, L, back] of [[F, W, 0.4], [F.sub(WALL, D, 0, 'left'), D, WALL], [F.sub(W - WALL, 0, 0, 'right'), D, WALL]]) {
    f.box(0, L, -0.02, H + 0.2, -back, -0.06, 'dark', 0); const n = Math.round(L / N.panel.v);
    for (let i = 0; i < n; i++) { const a = L * i / n + 0.006, b = L * (i + 1) / n - 0.006; f.box(a, b, 0.1, 0.985, -0.1, 0.03, 'panel', 0.014); f.box(a, b, 1.02, 2.6, -0.1, 0.015, 'panelw', 0.014); f.box(a, b, 2.64, H, -0.1, -0.01, 'panel', 0.012); }
    f.box(0, L, 0, 0.1, -0.1, 0.02, 'dark', 0);
  }
  for (const d of [2.4, 5.6]) for (const [a, b] of [[1.0, 5.2], [6.8, 11.0]]) { F.box(a, b, H - 0.4, H - 0.32, d - 0.09, d + 0.09, 'dark', 0.01); F.box(a + 0.03, b - 0.03, H - 0.41, H - 0.4, d - 0.06, d + 0.06, 'day', 0); F.area((a + b) / 2, H - 0.42, d, [0, -1, 0], b - a, 0.12, 0xfff0dc, 1.5); }
  for (const t of [2, 6, 10]) for (const d of [3, 6.5]) F.probe(t, 1.15, d);
  F.lamp(3, 3.4, 4, 0xfff0dc, 8, 9).lamp(9, 3.4, 4, 0xfff0dc, 8, 9);
}

/** The place the plan keeps free: a bay shut until the work asks for it. */
function reserve(S, F, name) {
  F.box(0.4, 11.6, 0, 5.0, BELT - 1.0, BELT - 0.5, 'dark', 0); F.box(0.4, 11.6, NICHE_H, 5.0, BELT - 0.55, BELT - 0.02, 'panel', 0.05);
  for (const [a, b] of [[0.4, 1.5], [10.5, 11.6]]) { F.box(a, b, 0.12, 1.1, BELT - 0.5, BELT - 0.1, 'panel', 0.02); F.box(a, b, 1.14, NICHE_H - 0.02, BELT - 0.5, BELT - 0.14, 'panelw', 0.02); F.box(a, b, 0, 0.12, BELT - 0.5, BELT - 0.12, 'dark', 0); }
  for (const t of [1.5, 10.5]) F.box(t - 0.09, t + 0.09, 0, NICHE_H, BELT - 0.5, BELT - 0.06, 'dark', 0.02);
  for (let i = 0; i < 13; i++) F.box(1.6, 10.4, 0.06 + i * 0.318, 0.06 + i * 0.318 + 0.306, BELT - 0.5, BELT - 0.2, 'panel', 0.03);
  F.box(1.6, 10.4, 0, 0.06, BELT - 0.4, BELT - 0.18, 'rubber', 0); F.box(9.7, 10.2, 0.95, 1.1, BELT - 0.2, BELT - 0.14, 'mark_y', 0.01);
  F.ink(6, 2.35, BELT - 0.1985, 6.4, 1.1, 'wall', (p, w, h) => { p.text(w / 2, h * 0.36, 'РЕЗЕРВ', 0.56, {align: 'center', color: INK.white, weight: 700, track: 0.1}); p.text(w / 2, h * 0.84, name, 0.2, {align: 'center', color: INK.white, track: 0.08}); }, {ppm: 150});
  F.box(3.4, 8.6, 4.12, 4.88, BELT - 0.04, BELT + 0.05, 'dark', 0.03); F.ink(6, 4.5, BELT + 0.05, 5.0, 0.66, 'wall', plate('+', 'РЕЗЕРВ', '96 М² ПОД НОВУЮ РАБОТУ', INK.grey), {ppm: 200, glow: 0.8});
}

/** The mouth of a niche: the beam over it with the station's lit plate, the line trolleys cross. */
function mouth(S, F, id) {
  const {name, code} = STATIONS[id];
  F.box(0.4, 11.6, NICHE_H - 0.15, 5.0, BELT - 0.55, BELT - 0.02, 'panel', 0.05); F.box(0.4, 11.6, NICHE_H - 0.17, NICHE_H - 0.15, BELT - 0.4, BELT - 0.2, 'day', 0);
  F.box(3.4, 8.6, 4.12, 4.88, BELT - 0.04, BELT + 0.05, 'dark', 0.03); F.ink(6, 4.5, BELT + 0.05, 5.0, 0.66, 'wall', plate(code, name, SUB[id], PLATE[id]), {ppm: 200, glow: 1.15});
}

const FILL = {
  store(S, F) {
    const sh = (f, a, b, d1) => rack(S, f, a, b, 0.06, d1, 1.95, 'ЗАПАС', INK.white, (i, y) => { let t = a + 0.35; while (t < b - 0.3) { const k = S.rnd(); if (i === 0 && k < 0.7) { block(f, t + 0.05, y, 0.4); t += 0.66; } else { const w = 0.3 + 0.16 * Math.floor(k * 3); f.box(t - w / 2 + 0.06, t + w / 2 + 0.06, y, y + 0.16 + 0.1 * Math.floor(S.rnd() * 3), 0.2, d1 - 0.06, S.pick(['mark_b', 'panelw', 'mark_b', 'panel']), 0.014); t += w + 0.1; } } });
    for (const [a, b] of [[0.4, 3.2], [3.5, 6.3], [6.6, 9.4]]) sh(F, a, b, 0.72);
    const R = F.sub(12 - WALL, 0, 0, 'right'); sh(R, 1.4, 4.2, 0.72); sh(R, 4.5, 7.3, 0.72);
    // Rows back to back in the middle, the ways between them N.people wide.
    for (const d of [2.9, 5.2]) { const B = F.sub(1.0, d, 0, 'same'), C = F.sub(8.6, d, 0, 'back'); sh(B, 0, 3.4, 0.72); sh(B, 3.7, 7.1, 0.72); sh(C, 0.5, 3.9, 0.72); sh(C, 4.2, 7.6, 0.72); }
  },
  lift(S, F) {
    // The platform of the freight lift, level with the floor: 6 containers on their marked places.
    F.box(2.2, 9.8, 0, 0.012, 1.6, 6.4, 'steel', 0); F.frameLine(2.0, 10.0, 1.4, 6.6, 0.16, 'hazard');
    for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) { const t = 2.8 + i * 2.2, d = 2.05 + j * 2.0; F.corners(t - 0.06, t + 1.56, d - 0.06, d + 1.56, 0.06, 0.3, 'mark_w'); F.ink(t + 0.75, 0.012, d + 0.75, 0.5, 0.5, 'floor', words(`${'АБ'[j]}${i + 1}`, 0.24), {ppm: 200, say: 'МЕСТО ' + 'АБ'[j] + (i + 1)}); if ((i + j) % 3 !== 1) crate(S, F, t + 0.125, d + 0.125, j ? 'mark_b' : 'panelw', `${'АБ'[j]}${i + 1}`); }
    for (const t of [1.7, 10.3]) { F.box(t - 0.22, t + 0.22, 0, 4.1, 1.2, 1.7, 'panel', 0.03); F.box(t - 0.22, t + 0.22, 0, 4.1, 6.3, 6.8, 'panel', 0.03); F.box(t - 0.08, t + 0.08, 0, 4.1, 1.7, 6.3, 'dark', 0); for (const y of [0.5, 1.0]) F.tube([t, y, 1.6], [t, y, 6.4], 0.03, 'mark_y', 10); }
  },
  fluids(S, F) {
    F.box(0.4, 11.6, 0, 0.22, 0.25, 3.3, 'mark_y', 0.02); F.box(0.52, 11.48, 0.14, 0.224, 0.37, 3.18, 'dark', 0);
    [['ТОПЛИВО', 'pipe_fuel', '#e9e9e4', '#7a4a20'], ['КИСЛОРОД', 'pipe_air', '#e9e9e4', '#1f5f9f'], ['ОХЛАЖДЕНИЕ', 'pipe_wtr', '#e9e9e4', '#23743f']].forEach(([s, m, c, b], i) => {
      const t = 2.3 + i * 3.7; F.tube([t, 0.5, 1.75], [t, 3.4, 1.75], 1.15, 'panelw', 40, {dens: 20}); F.ball([t, 3.4, 1.75], [1.15, 0.4, 1.15], 'panelw', 36); F.tube([t, 0.22, 1.75], [t, 0.5, 1.75], 1.0, 'dark', 36); for (const y of [0.62, 3.2]) F.tube([t, y - 0.05, 1.75], [t, y + 0.05, 1.75], 1.17, 'panel', 40); F.tube([t, 2.3, 1.75], [t, 2.62, 1.75], 1.155, m, 40, {caps: false});
      F.box(t - 0.75, t + 0.75, 1.3, 1.75, 2.82, 2.95, 'dark', 0.02); F.ink(t, 1.52, 2.95, 1.44, 0.4, 'wall', flowTag(s, c, b), {ppm: 300});
      F.box(t - 0.3, t + 0.3, 0, 1.25, 3.6, 4.05, 'panel', 0.03); F.ink(t, 1.05, 4.05, 0.5, 0.16, 'wall', tag(s, '#15171a'), {ppm: 400}); F.tube([t - 0.12, 0.72, 4.05], [t - 0.12, 0.72, 4.12], 0.07, m, 20); F.tube([t + 0.14, 0.72, 4.05], [t + 0.14, 0.72, 4.07], 0.08, 'panelw', 20);
      F.tube([t, 0.6, 2.9], [t, 0.6, 3.6], 0.07, m, 16); F.tube([t + 0.2, 0.1, 3.8], [t + 0.2, 0.1, 7.9], 0.05, m, 14);
    });
    F.line(0.4, 11.6, 4.7, 4.78, 'mark_y'); F.ink(6, 0, 6.6, 4.4, 0.3, 'floor', words('ОГОНЬ НЕ БЛИЖЕ 6 М', 0.17, {color: INK.yellow}), {ppm: 200});
  },
  power(S, F) {
    for (let i = 0; i < 7; i++) { const a = 0.6 + i * 1.5; F.box(a, a + 1.4, 0.1, 2.3, 0.1, 0.95, 'panel', 0.02); F.box(a + 0.03, a + 1.37, 0.16, 2.24, 0.94, 0.965, 'panelw', 0.012); for (let k = 0; k < 5; k++) F.box(a + 0.25, a + 1.15, 0.35 + k * 0.05, 0.37 + k * 0.05, 0.96, 0.972, 'dark', 0); F.ink(a + 0.7, 1.95, 0.965, 1.0, 0.2, 'wall', tag(`ЯЧЕЙКА ${i + 1}`, '#15171a', null, 0.1), {ppm: 260}); F.box(a + 0.45, a + 0.95, 1.3, 1.65, 0.96, 0.975, 'black', 0.01); F.box(a + 0.5, a + 0.6, 1.5, 1.6, 0.975, 0.98, i === 4 ? 'amber' : 'green', 0); }
    F.ink(5.85, 0, 0.98 + N.panelClear.v / 2, 10.5, N.panelClear.v, 'floor', keepClear(INK.yellow, 'ПЕРЕД ЩИТОМ ПУСТО · 2 М', 0.16, 0.22), {ppm: 110});
    for (const t of [3.5, 8.5]) { F.box(t - 0.5, t + 0.5, 0, 1.3, 5.2, 5.9, 'mark_y', 0.04); F.tube([t, 0.9, 5.9], [t, 0.9, 6.0], 0.32, 'rubber', 28); F.tube([t, 0.9, 5.88], [t, 0.9, 6.02], 0.14, 'steel', 20); }
  },
  crew(S, F) {
    F.box(0.3, 4.2, 0.0, 1.05, 1.4, 2.0, 'panelw', 0.03); F.box(0.25, 4.25, 1.05, 1.1, 1.3, 2.15, 'bench', 0.01); for (const t of [1.1, 2.6]) { F.box(t, t + 0.6, 1.18, 1.55, 1.55, 1.58, 'dark', 0.01); F.ink(t + 0.3, 1.37, 1.545, 0.54, 0.32, [[-1, 0, 0], [0, 1, 0]], (p, w, h) => { p.fill(0, 0, w, h, '#0b2233'); }, {glow: 1, ppm: 200}); }
    for (let i = 0; i < 9; i++) { const a = 5.2 + i * 0.62; F.box(a + 0.01, a + 0.61, 0.1, 2.1, 0.05, 0.6, 'panel', 0.01); F.box(a + 0.03, a + 0.59, 0.14, 2.06, 0.59, 0.615, i % 3 ? 'panelw' : 'mark_g', 0.012); F.ink(a + 0.31, 1.75, 0.615, 0.24, 0.16, 'wall', tag(String(i + 1).padStart(2, '0'), i % 3 ? '#15171a' : INK.white), {ppm: 300}); }
    F.box(5.4, 10.6, 0.4, 0.46, 1.6, 2.0, 'wood', 0.012); for (const t of [5.7, 8, 10.3]) F.box(t - 0.03, t + 0.03, 0, 0.4, 1.65, 1.95, 'dark', 0);
    F.line(0.3, 11.7, 4.0, 4.06, 'mark_w'); F.ink(6, 0, 5.6, 4.0, 0.4, 'floor', words('КАСКИ НАДЕТЬ ЗДЕСЬ', 0.2), {ppm: 200});
  },
  gear(S, F) {
    // Places of what goes out to the ship: the paint waits for the machine.
    [['ТЯГАЧ', 0.8, 3.6], ['ПЛАТФОРМА', 4.4, 7.4], ['КОЗЛЫ', 8.2, 11.2]].forEach(([s, a, b], i) => {
      F.corners(a, b, 1.0, 5.6, 0.08, 0.6, 'mark_w'); F.ink((a + b) / 2, 0, 6.1, 2.4, 0.36, 'floor', words(s, 0.22), {ppm: 200}); if (i === 1) { F.ink((a + b) / 2, 0, 3.3, 2.2, 0.9, 'floor', words(['У КОРАБЛЯ', 'МЕСТО НЕ ЗАНИМАТЬ'], 0.17, {color: INK.grey}), {ppm: 200}); return; }
      if (i === 0) { F.box(a + 0.5, b - 0.5, 0.25, 0.8, 1.3, 5.0, 'mark_y', 0.08); F.box(a + 0.6, b - 0.6, 0.8, 1.35, 1.4, 2.6, 'dark', 0.06); for (const t of [a + 0.45, b - 0.45]) for (const d of [2.0, 4.3]) { F.tube([t - 0.14, 0.42, d], [t + 0.14, 0.42, d], 0.42, 'rubber', 28); F.tube([t - 0.15, 0.42, d], [t + 0.15, 0.42, d], 0.2, 'panel', 20); } F.tube([(a + b) / 2, 0.45, 5.0], [(a + b) / 2, 0.4, 5.5], 0.05, 'steel', 12); }
      else for (const d of [1.6, 3.0, 4.4]) { F.box(a + 0.4, b - 0.4, 1.0, 1.12, d - 0.08, d + 0.08, 'orange', 0.02); for (const t of [a + 0.5, b - 0.5]) for (const e of [-1, 1]) F.tilt(t, 0.5, d + e * 0.2, 0.08, 1.05, 0.08, 'orange', {rx: -e * 0.38, cut: 0.01}); }
    });
  },
  waste(S, F) {
    [['МЕТАЛЛ', 'panel', INK.white], ['ВЕТОШЬ', 'mark_b', INK.white], ['МАСЛО', 'mark_y', INK.black], ['ОПАСНОЕ', 'mark_r', INK.white]].forEach(([s, m, c], i) => { const a = 0.7 + i * 2.75; F.box(a, a + 2.2, 0.18, 1.5, 0.4, 2.0, m, 0.04); F.box(a - 0.05, a + 2.25, 1.42, 1.56, 0.35, 2.05, 'dark', 0.03); for (const t of [a + 0.3, a + 1.9]) F.box(t - 0.12, t + 0.12, 0, 0.2, 0.5, 1.9, 'dark', 0.01); F.ink(a + 1.1, 0.85, 2.0, 1.7, 0.4, 'wall', tag(s, c, null, 0.2), {ppm: 220}); F.frameLine(a - 0.15, a + 2.35, 0.25, 2.25, 0.06, 'mark_w'); });
    F.ink(6, 0, 4.4, 4.0, 0.4, 'floor', words('ВНИЗ ПО СМЕНЕ · 06:00', 0.2), {ppm: 200});
  },
};
export function crate(S, F, t, d, mat, s, y = 0.012) {
  const a = 1.25; F.box(t + 0.03, t + a - 0.03, y + 0.1, y + a - 0.03, d + 0.03, d + a - 0.03, mat, 0.03);
  for (const i of [0, 1]) for (const j of [0, 1]) F.box(t + i * (a - 0.12), t + i * (a - 0.12) + 0.12, y, y + a, d + j * (a - 0.12), d + j * (a - 0.12) + 0.12, 'dark', 0.015);
  for (const y1 of [0.0, a - 0.12]) for (const j of [0, 1]) F.box(t, t + a, y + y1 + 0.01, y + y1 + 0.11, d + j * (a - 0.1), d + j * (a - 0.1) + 0.1, 'dark', 0.012);
  F.ink(t + a / 2, y + a * 0.56, d + a - 0.03, 0.8, 0.26, 'wall', tag(s, mat === 'panelw' ? '#15171a' : INK.white, null, 0.18), {ppm: 260});
}

/** Where a person leaves the hall: the doors stand in the back wall, and the green way ends on their axis. */
export const EXITS = [{id: 'А', t: 15}, {id: 'Б', t: 33}].map((e) => ({...e, x: HALL.x0 + e.t, z: HALL.z0}));
/** What lies under the gate's sill (the city: the floor of the hangars at +20, the bed of the rift at −470). */
const DROP = 490;

/**
 * The paint of the pad: the ship's own drawing laid on the floor. One chain gives
 * every place: hull → red line → way of the people → door. Strong marks first.
 */
function pad(S, at) {
  const w = S.world, R = RED, lw = N.padLine.v, {gear, engines} = SHIP, P = new Paint(w), g = N.people.v;
  S.dens = 16;
  // Граница: nothing but the service in hand stands inside. The line is whole, nothing lies on it.
  P.stage('граница').frame(R.x0, R.x1, R.z0, R.z1, lw, 'mark_r').rule('Красная линия', 'Корабль движется: не входить', [R.x0, R.z0, R.x1, R.z1], {id: 'red', when: 'move'});
  // Запрет: the edge of the floor, the engines' jet, the floor before a door.
  P.stage('запрет');
  for (const [a, b] of [[GATE.x0, -0.5], [0.5, GATE.x1]]) { w.box(a, b, 0, 0.0025, 35.2, 35.55, 'hazard', 0); P.keep(a, 35.2, b, 35.55); }
  P.rule('Край', `За воротами пол кончается: вниз ${DROP} м`, [GATE.x0, 35.2, GATE.x1, 36.8], {id: 'edge', when: 'always'});
  for (const [x, z] of engines) { const d0 = R.z0 + lw + 0.12, d1 = z - 0.75; P.plate(x + Math.sign(x) * 0.4, (d0 + d1) / 2, 2.0, d1 - d0, keepClear(INK.yellow, ['СТРУЯ', 'НЕ СТОЯТЬ'], 0.19, 0.3), {ppm: 130, turn: 2, say: 'СТРУЯ'}); P.rule('Струя двигателя', 'Двигатель работает: струя бьёт к задней стене', [x - 1.4, R.z0, x + 1.4, z], {id: 'jet', when: 'engine'}); }
  for (const e of EXITS) P.keep(e.x - g / 2, 0, e.x + g / 2, 1.42).rule(`Выход ${e.id}`, 'Перед дверью всегда пусто', [e.x - g / 2, 0, e.x + g / 2, 1.42], {id: 'exit', when: 'always'});
  // Место: what stands here, or comes to stand: gear, nose, a service at each port of the hull.
  P.stage('место');
  P.strip(-1.6, 1.6, 27.1, 27.3, 'mark_y');
  for (const [x, z] of gear) { w.line(x - 0.75, x + 0.75, z - 0.05, z + 0.05, 'mark_w'); w.line(x - 0.05, x + 0.05, z - 0.75, z + 0.75, 'mark_w'); w.arc(x, z, 0.9, 0.98, 0, 6.2832, 'mark_w', {y: 0.0022}); P.keep(x - 0.98, z - 0.98, x + 0.98, z + 0.98); }
  const zones = [['1', 'УЗЛЫ', R.x0 + 0.27, -5.25, 15.0, 19.2], ['2', 'ГРУЗ', -2.4, 2.4, R.z0 + 0.27, 8.6], ['3', 'ЗАПРАВКА', 5.25, R.x1 - 0.27, 11.8, 16.2], ['4', 'ПИТАНИЕ', 5.25, R.x1 - 0.27, 22.4, 25.6], ['5', 'ЭКИПАЖ', -1.6, 1.6, 27.45, R.z1 - 0.27]];
  for (const [n, s, x0, x1, z0, z1] of zones) P.corners(x0, x1, z0, z1, 0.1, 0.5, 'mark_w').rule(`Место ${n}`, `${s[0]}${s.slice(1).toLowerCase()}: только техника этой работы`, [x0, z0, x1, z1], {id: 'zone', when: 'always'});
  // Hoses come out of the floor at the port they serve: pits, not hoses across the hall.
  for (const [x, z, m, s] of [[7.3, 13.1, 'pipe_fuel', 'Т'], [7.3, 14.0, 'pipe_air', 'К'], [7.3, 14.9, 'pipe_wtr', 'О'], [7.3, 24.0, 'mark_y', 'П']]) { w.box(x - 0.34, x + 0.34, 0, 0.02, z - 0.34, z + 0.34, 'steel', 0.004); w.box(x - 0.28, x + 0.28, 0.02, 0.026, z - 0.28, z + 0.28, m, 0.003); P.keep(x - 0.34, z - 0.34, x + 0.34, z + 0.34); w.ink(x, 0.026, z, 0.34, 0.34, 'floor', (p, a, b) => p.text(a / 2, b / 2, s, 0.22, {align: 'center', color: INK.white, weight: 600, turn: Math.PI}), {ppm: 260, turn: 1}); }
  // The lift fans over the floor: where air is blown down when the ship lands.
  for (const [x, z] of SHIP.fans) P.ring(x, z, 1.25, 1.31, 0, 6.2832, 'mark_y', {dash: 0.3, gap: 0.2, y: 0.0024});
  // Путь: the ship's guide line, then the people from their doors, then the carts, which stop before people.
  P.stage('путь');
  P.strip(-lw / 2, lw / 2, 27.42, R.z1 - lw - 0.1, 'mark_y').strip(-lw / 2, lw / 2, R.z1 + 0.1, 35.6, 'mark_y');
  const front = R.z1 + 0.3 + g / 2, [A, B] = EXITS, crew = SLOTS[at.crew], cz = crew.mid[1];
  P.way('people', [[A.x, 1.5], [A.x, front], [B.x, front], [B.x, 1.5]], g);
  if (crew.side !== '-z') { const s = Math.sign(crew.mid[0]), x = s < 0 ? A.x : B.x, z = Math.abs(cz - front) < 3 ? front : Math.min(cz, front); P.way('people', [[x, z], [crew.mid[0] - s * 0.5, z]], g); }
  // The lane of the units and the lane of the cargo, from the port to the station's mouth.
  const lane = (port, id) => { const m = SLOTS[at[id]], q = SHIP.points[port]; if (m.side === '-z') return P.way('carts', [[0, R.z0], [0, 0.4]], 3.2, {solid: true}); const s = Math.sign(m.mid[0]), z = Math.max(m.a + 1.6, Math.min(m.b - 1.6, q.at[1])); return s < 0 ? P.way('carts', [[R.x0, z], [HALL.x0 + 0.3, z]], g) : null; };
  lane('hatch', 'repair'); if (SLOTS[at.lift].side === '-z') lane('cargo', 'lift');
  P.layWays();
  // Слово: a line without a word is only guessed (the blind look, 2026-12-23).
  P.stage('слово');
  const no = (p, l, h) => p.text(l / 2, h / 2, 'КОРАБЛЬ ДВИЖЕТСЯ: НЕ ВХОДИТЬ', 0.2, {align: 'center', color: INK.red, weight: 700, track: 0.06, max: l * 0.99}), off = lw + 0.1 + 0.14;
  for (const z of [10.5, 25.5]) for (const s of [-1, 1]) P.word('НЕ ВХОДИТЬ', near(z, z - 7, z + 7, (v) => [s < 0 ? R.x0 + off : R.x1 - off, v, s < 0 ? 1 : 3]).filter(([, v]) => v > R.z0 + 2.6 && v < R.z1 - 2.6), 4.6, 0.28, no, {ppm: 220, gap: 0.08});
  for (const s of [-1, 1]) P.word('НЕ ВХОДИТЬ', near(s * 4.9, -7.4, 7.4, (v) => [v, R.z1 - off, 0]), 4.6, 0.28, no, {ppm: 220, gap: 0.08});
  P.word('СТОП НОСА', [[2.8, 27.2, 2]], 1.7, 0.3, words('СТОП НОСА', 0.17, {color: INK.yellow}), {ppm: 200});
  // The way says where it leads, for those who walk on it: always towards the nearer door.
  const exitSign = (id) => (p, l, h) => { walker(p, l, h * 0.5, 0); p.text(l / 2, h * 0.66, `ВЫХОД ${id}`, 0.2, {align: 'center', color: INK.green, weight: 700, max: l}); p.arrow(l / 2, h * 0.87, h * 0.2, l * 0.42, INK.green, -Math.PI / 2); };
  for (const e of EXITS) for (const z of [6, 13, 25]) P.word(`ВЫХОД ${e.id}`, near(z, z - 2, z + 2, (v) => [e.x, v, 0]), 0.98, 1.9, exitSign(e.id), {ppm: 190});
  for (const e of EXITS) P.word(`ВЫХОД ${e.id}`, near(Math.sign(e.x) * 5.2, -7.4, 7.4, (v) => [v, front, e.x < 0 ? 3 : 1]).filter(([v]) => v * e.x > 0), 0.98, 1.9, exitSign(e.id), {ppm: 190});
  // The number of a service stands beside the way that leads to it, turned to the person who comes.
  const side = g + 0.3 + 0.16 + 0.28;
  P.word('1 УЗЛЫ', [...near(19.7, 18.9, 23, (v) => [R.x0 - side, v, 1]), ...near(14.4, 10, 15, (v) => [R.x0 - side, v, 1])], 2.7, 0.56, zone('1', 'УЗЛЫ'), {ppm: 170});
  P.word('2 ГРУЗ', [[0, R.z0 - 0.42, 2]], 2.4, 0.56, zone('2', 'ГРУЗ'), {ppm: 170});
  for (const [n, s, z] of [['3', 'ЗАПРАВКА', 14], ['4', 'ПИТАНИЕ', 24]]) P.word(`${n} ${s}`, near(z, z - 3, z + 3, (v) => [R.x1 + side, v, 3]), 2.7, 0.56, zone(n, s), {ppm: 170});
  P.word('5 ЭКИПАЖ', near(-2.2, -8, -1.6, (v) => [v, front + g / 2 + 0.16 + 0.28, 0]), 2.7, 0.56, zone('5', 'ЭКИПАЖ'), {ppm: 170});
  P.word('ГРУЗ', [[0, 2.8, 0]], 1.0, 1.8, arrow(INK.white, -Math.PI / 2), {ppm: 140});
  for (const f of [0.34, 0.74]) for (const w1 of P.ways.filter((q) => q.kind === 'carts' && !q.v)) P.word('СТРЕЛКА', near(w1.r[2] + (w1.r[0] - w1.r[2]) * f, w1.r[0] + 0.8, w1.r[2] - 0.8, (v) => [v, w1.a[1], 0]), 1.1, 0.6, arrow(INK.white, Math.PI), {ppm: 160});
  for (const x of [-6, 6]) P.word('КРАЙ', [[x, 34.86, 2]], 5.4, 0.36, words(`КРАЙ · ВНИЗ ${DROP} М`, 0.24, {color: INK.yellow, weight: 700}), {ppm: 160});
  P.word('А1', [[-17.5, 32.7, 2], [-17.5, 28, 2]], 5.6, 2.3, words('А1', 1.7, {weight: 700}), {ppm: 90, dens: 10});
  if (P.lost.length) throw new Error(`the pad's marks do not fit: ${P.lost.join('; ')}`);
  S.rules = P.rules;
}
function walker(p, w, h) { p.circle(w / 2, h * 0.13, h * 0.09, 0, '', {fill: INK.green}); p.line([[w / 2, h * 0.26], [w / 2, h * 0.58]], h * 0.13, INK.green, {cap: 'round'}); p.line([[w * 0.5, h * 0.58], [w * 0.28, h * 0.92]], h * 0.08, INK.green, {cap: 'round'}); p.line([[w * 0.5, h * 0.58], [w * 0.74, h * 0.9]], h * 0.08, INK.green, {cap: 'round'}); p.line([[w * 0.5, h * 0.3], [w * 0.22, h * 0.5]], h * 0.06, INK.green, {cap: 'round'}); p.line([[w * 0.5, h * 0.3], [w * 0.8, h * 0.46]], h * 0.06, INK.green, {cap: 'round'}); }

/** The work platform at the hatch: the hatch is 3.5 m up, a person reaches 2.1 (N.reachTop), so the drawing asks for a deck at 2.3. */
function platform(S) {
  const F = S.frame({o: [RED.x0 + 0.45, 19.0], u: [0, -1], n: [1, 0]}), W = 3.6, D = 2.0, H = 2.3;
  S.dens = 30;
  for (const t of [0.05, W - 0.05]) for (const d of [0.05, D - 0.05]) { F.box(t - 0.04, t + 0.04, 0.16, H, d - 0.04, d + 0.04, 'orange', 0.008); F.tube([t, 0.1, d - 0.04], [t, 0.1, d + 0.04], 0.1, 'rubber', 20); }
  F.box(0, W, H - 0.12, H - 0.04, 0, 0.08, 'orange', 0.01).box(0, W, H - 0.12, H - 0.04, D - 0.08, D, 'orange', 0.01).box(0, 0.08, H - 0.12, H - 0.04, 0, D, 'orange', 0.01).box(W - 0.08, W, H - 0.12, H - 0.04, 0, D, 'orange', 0.01); F.box(0, W, H - 0.04, H, 0, D, 'grate', 0);
  for (const d of [0.05, D - 0.05]) for (const [a, b] of [[0.2, H - 0.3], [H - 0.3, 0.2]]) F.tube([0.05, a, d], [W - 0.05, b, d], 0.022, 'orange', 8);
  // Rails round it, open towards the hull; the stair on the far end; the hoist's post.
  const rail = (a, b) => { for (const y of [0.55, 1.1]) F.tube([a[0], H + y, a[1]], [b[0], H + y, b[1]], 0.022, 'mark_y', 10); F.box(Math.min(a[0], b[0]) - 0.005, Math.max(a[0], b[0]) + 0.005, H, H + 0.14, Math.min(a[1], b[1]) - 0.005, Math.max(a[1], b[1]) + 0.005, 'panel', 0); };
  rail([0.05, 0.05], [2.7, 0.05]); rail([W - 0.05, 0.05], [W - 0.05, D - 0.05]); rail([0.05, 0.9], [0.05, D - 0.05]); for (const [t, d] of [[0.05, 0.05], [1.4, 0.05], [2.7, 0.05], [W - 0.05, 0.05], [W - 0.05, D - 0.05], [0.05, D - 0.05], [0.05, 0.9]]) F.tube([t, H, d], [t, H + 1.1, d], 0.022, 'mark_y', 10);
  const n = 10; for (let i = 0; i < n; i++) F.box(-0.25 * (n - i) + 0.02, -0.25 * (n - i) + 0.29, H * (i + 1) / (n + 1) - 0.03, H * (i + 1) / (n + 1), 0.1, 0.85, 'grate', 0); for (const d of [0.08, 0.87]) { F.tube([-2.6, 0.05, d], [0.05, H, d], 0.035, 'orange', 10); F.tube([-2.5, 1.05, d], [0.05, H + 1.1, d], 0.02, 'mark_y', 10); }
  F.box(2.8, 3.5, H, H + 0.02, 0.1, 1.2, 'rubber', 0); block(F, 1.2, H, 0.6); F.box(2.1, 2.5, H, H + 0.24, 0.25, 0.55, 'mark_r', 0.012);
  F.ink(W / 2, H - 0.08, 0.0, 1.6, 0.075, [[-1, 0, 0], [0, 1, 0]], () => {}, {ppm: 60});
  F.dim([W + 0.2, 0, D], [W + 0.2, H, D], 'reachTop'); F.zone('hands2', 'ЛЮК В РУКАХ', 0.4, 3.2, D, D + 0.7, {y0: H + 0.8, y1: H + 1.7, why: 'reachTop'});
}

function overlay(S, plan) {
  const w = S.world, {at} = plan, R = RED;
  // Ways that share a lane lie side by side, a hand apart.
  plan.flows.forEach((f, i) => { const k = (i - (plan.flows.length - 1) / 2) * 0.24; S.draw.flows.push({kind: f.kind, name: f.what, n: f.n, metres: f.metres, lift: (i % 4) * 34, pts: f.pts.map(([x, z]) => [x + k, 0.03, z + k])}); });
  w.zone('red', 'КОРАБЛЬ И ЕГО СЕРВИС', R.x0, R.x1, R.z0, R.z1, {why: 'red'});
  w.dim([5, 0.02, 7.0], [R.x1, 0.02, 7.0], 'red').dim([R.x0, 0.02, 7.0], [-5, 0.02, 7.0], 'red').dim([-5, 0.02, 7.0], [5, 0.02, 7.0], null).dim([-24, 0.02, 35.2], [24, 0.02, 35.2], 'module').dim([22.6, 0.02, 36], [22.6, 0.02, 0], 'module').dim([-23, 0.02, 0], [-23, 0.02, 6], 'module');
  w.dim([-12, 0.02, 33.6], [12, 0.02, 33.6], 'gate');
  for (const [id, slot] of Object.entries(at)) { const s = SLOTS[slot], F = frameOf(S, slot), n = STATIONS[id]; F.zone('station', `${n.code} · ${n.name}`, 0.4, 11.6, 0.1, 7.9, {why: 'module'}); }
}

/** The whole scene of the drawing. */
export function buildHall(plan) {
  const S = new Solids('bp_hall'), {at} = plan, ys = [1.65, 0.9];
  const inHall = [...grid(-22.5, 22.5, 1, 35, 4.2, ys), ...[-12, 0, 12].flatMap((x) => [[x, 5.5, 16], [x, 4, 44], [x, 1.65, 42], [x, 9, 6]]), ...[-24.7, 24.7].flatMap((x) => [4, 18, 32].map((z) => [x, 6.6, z]))];
  S.room('hall', {dens: 13, sun: 1, eyes: inHall});
  shell(S, at);
  for (const [x, z] of [[-14, 6], [0, 3], [14, 6], [-14, 18], [14, 18], [-14, 30], [0, 31], [14, 30], [-20, 12], [20, 12], [-20, 24], [20, 24], [-6.8, 17], [6.8, 14], [0, 8]]) S.world.probe(x, 1.15, z);
  for (const [x, z] of [[-14, 8], [14, 8], [-14, 28], [14, 28]]) S.world.lamp(x, 10.5, z, 0xdcebff, 70, 30);
  // The places of work round the ship are lit brighter than the ways: the drawing says where.
  for (const [x, z, p] of [[-6.6, 17, 150], [0, 7.4, 150], [6.7, 14, 130], [6.7, 24, 100], [0, 28.6, 110]]) S.world.spot([x * 1.25, 12.3, z], [x, 0, z], 0xfff2e2, p, {angle: 42, soft: 0.8, reach: 16, air: 0.35});
  pad(S, at); platform(S);
  for (const [id, slot] of Object.entries(at)) {
    const F = frameOf(S, slot), mine = id === 'repair';
    S.room(id, {dens: mine ? 26 : 16, eyes: [...eyesOf(F, mine ? 1.1 : 2.4, ys), ...(mine ? eyesOf(F, 2.6, [1.2]) : []), ...inHall.filter((_, i) => i % 5 === 0)]});
    if (mine) shop(S, F); else { niche(S, F); S.dens = 20; FILL[id]?.(S, F); }
    mouth(S, F, id);
  }
  // Nine places, eight jobs: the ninth waits, shut.
  S.rooms.length && S.room('rest', {dens: 12, sun: 1, eyes: inHall});
  for (const id of Object.keys(SLOTS)) if (!Object.values(at).includes(id)) reserve(S, frameOf(S, id), 'МЕСТО ДЛЯ РОСТА');
  overlay(S, plan);
  return S;
}
