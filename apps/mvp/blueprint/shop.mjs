// The repair shop: a niche 12 m wide and 8 m deep, one bench, built from the
// work and not from a picture. The unit comes in on a trolley from the left and
// leaves ready to the right; every thing stands where its step of the work is.
//
//   in → rack «ПРИНЯТО» → the trolley's place → crane → bench → test stand → rack «ГОТОВО» → store
//                                                                   ↘ box «БРАК» → waste
import {Paint} from './paint.mjs';
import {N} from './norms.mjs';
import {INK, words, arrow, keepClear, tag, flowTag, zone} from './pen.mjs';
import {BOARD, TOOLS, MAT, shadowBoard, benchMat, kanban, stepScreen, testScreen, volt, flame, level} from './shop-art.mjs';

export const W = 12, D = 8, H = 4.2;
/** Half of a wall between two niches: each side brings its own. */
export const WALL = 0.1;
const BENCH = {t0: 4.1, t1: 7.1, d0: 0.12, d1: 0.92, h: N.benchH.v};
const LANE = N.people.v;

function walls(S, F) {
  /** Panels between t0 and t1: a dark foot, a dado, a service rail, pale panels, a band for the mains. */
  const wall = (f, t0, t1, back = WALL) => {
    f.box(t0, t1, -0.02, H + 0.2, -back, -0.06, 'dark', 0);
    const n = Math.max(1, Math.round((t1 - t0) / N.panel.v));
    for (let i = 0; i < n; i++) {
      const a = t0 + (t1 - t0) * i / n + 0.006, b = t0 + (t1 - t0) * (i + 1) / n - 0.006;
      f.box(a, b, 0.1, 0.985, -0.1, 0.03, 'panel', 0.014);
      f.box(a, b, 1.165, 2.52, -0.1, 0.02, 'panelw', 0.014);
      f.box(a, b, 2.62, H, -0.1, -0.02, 'panel', 0.01);
    }
    f.box(t0, t1, 0, 0.1, -0.1, 0.015, 'dark', 0.004);
    f.box(t0, t1, 1.0, 1.15, -0.1, 0.045, 'dark', 0.012);
    f.box(t0, t1, 2.54, 2.6, -0.1, 0.0, 'dark', 0);
    // The level of one metre from the clean floor: every height in the shop is counted from it.
    f.box(t0, t1, 1.069, 1.081, 0.045, 0.047, 'mark_b', 0);
  };
  wall(F, 0, W, 0.4); wall(F.sub(WALL, D, 0, 'left'), 0, D); wall(F.sub(W - WALL, 0, 0, 'right'), 0, D);
  // Sockets on the rail: power, air, data.
  for (const t of [1.2, 3.6, 4.35, 5.2, 6.0, 6.85, 9.95, 11.2]) {
    F.box(t - 0.11, t + 0.11, 1.015, 1.135, 0.04, 0.056, 'panel', 0.004); F.box(t - 0.09, t - 0.035, 1.035, 1.09, 0.05, 0.06, 'black', 0.004);
    F.tube([t, 1.062, 0.05], [t, 1.062, 0.075], 0.018, 'mark_b', 14); F.box(t + 0.04, t + 0.09, 1.035, 1.09, 0.05, 0.06, 'orange', 0.004);
  }
  F.ink(3.0, 1.21, 0.0212, 0.34, 0.07, 'wall', level, {ppm: 700});
  // The mains under the ceiling, each with its colour, its name and its way.
  const mains = [[2.74, 0.034, 'pipe_air', 'ВОЗДУХ 6 БАР', '#e9e9e4', '#1f5f9f'], [2.88, 0.034, 'pipe_n2', 'АЗОТ', '#15171a', '#d9a514'], [3.03, 0.05, 'pipe_wtr', 'ОХЛАЖДЕНИЕ', '#e9e9e4', '#23743f']];
  for (const [y, r, m, s, c, b] of mains) {
    F.tube([0, y, 0.1], [W, y, 0.1], r, m, 16, {caps: false});
    for (const t of [0.6, 3.2, 5.9, 8.8, 11.4]) F.box(t - 0.03, t + 0.03, y - r - 0.03, y + r + 0.03, -0.02, 0.1 + r * 0.4, 'dark', 0.006);
    for (const t of [2.2, 7.6]) F.ink(t, y, 0.1 + r + 0.002, 0.62, r * 1.7, 'wall', flowTag(s, c, b), {ppm: 520});
  }
  // Drops from the mains to the rail at the bench, with a valve at the hand's height.
  for (const [t, y, m] of [[4.2, 2.74, 'pipe_air'], [6.98, 2.74, 'pipe_air'], [7.1, 2.88, 'pipe_n2']]) {
    F.tube([t, 1.13, 0.1], [t, y, 0.1], 0.018, m, 12, {caps: false}); F.tube([t, 1.52, 0.1], [t, 1.62, 0.1], 0.03, 'steel', 14); F.box(t - 0.05, t + 0.05, 1.56, 1.58, 0.13, 0.145, 'mark_r', 0.004);
  }
  // A cable tray and the duct that takes the bench's fumes.
  F.box(0, W, 3.2, 3.215, 0.02, 0.36, 'grate', 0); F.box(0, W, 3.2, 3.27, 0.35, 0.362, 'steel', 0.002);
  for (let i = 0; i < 4; i++) F.tube([0, 3.232, 0.06 + i * 0.05], [W, 3.232, 0.06 + i * 0.05], 0.014, ['rubber', 'mark_b', 'rubber', 'orange'][i], 8, {caps: false});
  F.tube([0, 3.66, 0.42], [W, 3.66, 0.42], 0.2, 'steel', 28, {caps: false});
  for (let i = 0; i < 10; i++) F.tube([0.58 + i * 1.2, 3.66, 0.42], [0.62 + i * 1.2, 3.66, 0.42], 0.212, 'steel', 28);
  F.ink(9.6, 3.66, 0.6225, 0.9, 0.13, 'wall', flowTag('ВЫТЯЖКА 900 М³/Ч', '#15171a', '#aab0b4'), {ppm: 400});
}

function ceiling(S, F) {
  F.box(0, W, H, H + 0.3, 0, D, 'panel', 0);
  for (let i = 0; i <= 6; i++) F.box(i * 2 - 0.09, i * 2 + 0.09, H - 0.24, H, 0.65, D, 'panel', 0.012);
  // Light by the work: most on the bench, less round it, least on the ways (N.luxWork, N.luxNear, N.luxFar).
  const strip = (t0, t1, d, power) => {
    F.box(t0, t1, H - 0.42, H - 0.34, d - 0.09, d + 0.09, 'dark', 0.01); F.box(t0 + 0.03, t1 - 0.03, H - 0.428, H - 0.42, d - 0.06, d + 0.06, 'day', 0);
    for (const t of [t0 + 0.4, t1 - 0.4]) F.tube([t, H - 0.36, d], [t, H, d], 0.008, 'steel', 6, {caps: false});
    F.area((t0 + t1) / 2, H - 0.44, d, [0, -1, 0], t1 - t0, 0.12, 0xfff0dc, power); F.area((t0 + t1) / 2, H - 0.32, d, [0, 1, 0], t1 - t0, 0.12, 0xfff0dc, power * 0.5);
  };
  strip(1.0, 5.0, 4.6, 3.4); strip(7.0, 11.0, 4.6, 3.4); strip(0.5, 2.4, 1.9, 2.6); strip(8.0, 10.6, 1.9, 3.0);
}

function bench(S, F) {
  const {t0, t1, d0, d1, h} = BENCH;
  S.dens = 60;
  F.box(t0, t1, h - 0.045, h, d0, d1, 'bench', 0.006); F.box(t0, t1, h - 0.085, h - 0.045, d0 + 0.02, d1 - 0.02, 'dark', 0.004); F.box(t0, t1, h - 0.05, h + 0.004, d1 - 0.002, d1 + 0.014, 'rubber', 0.005);
  for (const t of [t0 + 0.06, t1 - 0.06]) for (const d of [d0 + 0.08, d1 - 0.08]) { F.box(t - 0.035, t + 0.035, 0.03, h - 0.08, d - 0.035, d + 0.035, 'panel', 0.008); F.tube([t, 0, d], [t, 0.03, d], 0.045, 'dark', 16); }
  F.box(t0 + 0.06, t1 - 0.06, 0.2, 0.26, d0 + 0.05, d0 + 0.09, 'panel', 0.006);
  // Drawers left and right, room for the knees between them.
  const names = [['ОСНАСТКА', 'ИЗМЕРЕНИЯ', 'КРЕПЁЖ М5–М8', 'КРЕПЁЖ М3–М4', 'ЩУПЫ'], ['ВЕТОШЬ', 'УПЛОТНЕНИЯ', 'РАЗЪЁМЫ', 'ПЛОМБЫ']], parts = [[0.3, 0.22, 0.18, 0.15, 0.15], [0.34, 0.26, 0.2, 0.2]];
  [[t0 + 0.12, t0 + 0.72], [t1 - 0.72, t1 - 0.12]].forEach(([a, b], k) => {
    F.box(a, b, 0.1, h - 0.085, d0 + 0.04, d1 - 0.06, 'dark', 0.01);
    let y = 0.115;
    names[k].forEach((s, i) => {
      const q = (h - 0.085 - 0.115) * parts[k][i];
      F.box(a + 0.008, b - 0.008, y, y + q - 0.008, d1 - 0.075, d1 - 0.04, 'panelw', 0.006); F.box(a + 0.1, b - 0.1, y + q - 0.045, y + q - 0.03, d1 - 0.042, d1 - 0.024, 'steel', 0.004);
      F.ink((a + b) / 2, y + q / 2 - 0.02, d1 - 0.0398, 0.34, 0.04, 'wall', tag(s, '#3a4046', null, 0.02), {ppm: 900}); y += q;
    });
  });
  // The mat, the drawing on it, and the unit's parts on their outlines.
  F.box(MAT.t0, MAT.t0 + MAT.w, h, h + 0.004, MAT.d0, MAT.d0 + MAT.h, 'mat', 0.001); F.ink(MAT.t0 + MAT.w / 2, h + 0.004, MAT.d0 + MAT.h / 2, MAT.w, MAT.h, 'floor', benchMat, {ppm: 1100, dens: 90});
  const Y = h + 0.0055, X = (x) => MAT.t0 + x, Z = (y) => MAT.d0 + y;
  const put = (x, y, w, dd, y0, y1, mat, cut = 0.006) => F.box(X(x) - w / 2, X(x) + w / 2, Y + y0, Y + y1, Z(y) - dd / 2, Z(y) + dd / 2, mat, cut);
  const can = (x, y, r, y0, y1, mat, n = 20, o = {}) => F.tube([X(x), Y + y0, Z(y)], [X(x), Y + y1, Z(y)], r, mat, n, o);
  // 1 the lid, upside down, its seal showing
  put(0.27, 0.31, 0.42, 0.30, 0, 0.018, 'unit'); put(0.27, 0.31, 0.38, 0.26, 0.018, 0.022, 'rubber', 0.002); put(0.27, 0.31, 0.36, 0.24, 0.0185, 0.0235, 'unit', 0.002);
  for (const x of [0.1, 0.44]) for (const y of [0.2, 0.42]) can(x, y, 0.008, 0.018, 0.026, 'steel', 10);
  // 2 the body, open: walls, ribs, two cells still in it, the bus of copper
  put(0.83, 0.32, 0.50, 0.36, 0, 0.02, 'unit');
  for (const [x, y, w, d] of [[0.83, 0.151, 0.5, 0.022], [0.83, 0.489, 0.5, 0.022], [0.591, 0.32, 0.022, 0.316], [1.069, 0.32, 0.022, 0.316]]) put(x, y, w, d, 0.018, 0.15, 'unit', 0.004);
  for (let i = 0; i < 8; i++) put(0.625 + i * 0.0585, 0.504, 0.024, 0.012, 0.02, 0.13, 'dark', 0.002);
  for (let i = 0; i < 4; i++) put(0.665 + i * 0.09, 0.32, 0.006, 0.31, 0.02, 0.09, 'steel', 0.001);
  put(0.62, 0.32, 0.012, 0.3, 0.09, 0.1, 'brass', 0.002); for (const y of [0.24, 0.4]) put(0.95, y, 0.19, 0.014, 0.1, 0.106, 'brass', 0.002);
  const cell = (x, y, y0, m, w = 0.054, d = 0.234, hh = 0.075) => { put(x, y, w, d, y0, y0 + hh, m, 0.006); for (const s of [-1, 1]) put(x, y + s * d * 0.39, 0.024, 0.018, y0 + hh, y0 + hh + 0.008, 'brass', 0.002); };
  for (const x of [0.71, 0.8]) cell(x, 0.32, 0.02, 'cell', 0.07, 0.28, 0.08);
  for (const x of [0.62, 1.04]) for (const y of [0.18, 0.46]) can(x, y, 0.012, 0.02, 0.15, 'steel', 10);
  F.hose([[X(1.03), Y + 0.06, Z(0.3)], [X(1.0), Y + 0.13, Z(0.33)], [X(0.93), Y + 0.08, Z(0.31)], [X(0.9), Y + 0.03, Z(0.28)]], 0.006, 'mark_r', 8, 0.03);
  // 3 the cells taken out: the third place is empty, the new one comes from the store
  for (const i of [0, 1, 3]) cell(1.195 + i * 0.07, 0.315, 0, i === 1 ? 'cell_bad' : 'cell');
  // 4 the board
  put(1.655, 0.2, 0.25, 0.16, 0.003, 0.0055, 'pcb', 0.0005); for (const [x, y, w, d, e, m] of [[1.6, 0.17, 0.05, 0.05, 0.012, 'black'], [1.68, 0.17, 0.036, 0.036, 0.009, 'black'], [1.74, 0.2, 0.024, 0.09, 0.02, 'steel'], [1.6, 0.25, 0.07, 0.018, 0.016, 'panelw'], [1.69, 0.25, 0.03, 0.022, 0.012, 'black']]) put(x, y, w, d, 0.0055, 0.0055 + e, m, 0.0015);
  for (let i = 0; i < 5; i++) can(1.555 + i * 0.012, 0.21, 0.004, 0.0055, 0.018, i % 2 ? 'steel' : 'orange', 8);
  // 5 the fan
  can(1.6, 0.455, 0.075, 0, 0.032, 'dark', 28, {caps: false}); can(1.6, 0.455, 0.066, 0.002, 0.006, 'dark', 28); can(1.6, 0.455, 0.022, 0.004, 0.032, 'panelw', 18);
  for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2; F.tilt(X(1.6 + Math.cos(a) * 0.043), Y + 0.018, Z(0.455 + Math.sin(a) * 0.043), 0.042, 0.003, 0.024, 'panelw', {ry: -a, rx: 0.5, cut: 0.001}); }
  // 6 the connectors, 7 the bolts in a round tray in the order they were taken out
  for (const x of [1.793, 1.847]) { can(x, 0.43, 0.02, 0, 0.03, 'orange', 16); can(x, 0.43, 0.014, 0.03, 0.04, 'brass', 14); }
  can(1.96, 0.31, 0.06, 0, 0.004, 'steel', 28); can(1.96, 0.31, 0.06, 0, 0.012, 'steel', 28, {caps: false});
  for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; can(1.96 + Math.cos(a) * 0.04, 0.31 + Math.sin(a) * 0.04, 0.0065, 0.004, 0.016, 'steel', 6); }
  // The torque wrench is off the board: it lies at the right hand.
  F.tilt(6.86, h + 0.018, 0.55, 0.034, 0.03, 0.15, 'dark', {ry: 0.12, cut: 0.01}); F.tilt(6.843, h + 0.018, 0.32, 0.02, 0.018, 0.33, 'steel', {ry: 0.12, cut: 0.004}); F.tube([6.822, h + 0.004, 0.15], [6.822, h + 0.03, 0.15], 0.03, 'steel', 18);
  // At the left end: the vice and three bottles.
  F.box(4.2, 4.44, h, h + 0.05, 0.62, 0.86, 'orange', 0.012); F.box(4.27, 4.37, h + 0.05, h + 0.16, 0.6, 0.86, 'orange', 0.02);
  for (const d of [0.86, 0.925]) F.box(4.27, 4.37, h + 0.12, h + 0.165, d, d + 0.04, 'steel', 0.004);
  F.box(4.285, 4.355, h + 0.05, h + 0.12, 0.92, 0.99, 'orange', 0.012); F.tube([4.32, h + 0.085, 0.99], [4.32, h + 0.085, 1.06], 0.012, 'steel', 12); F.tube([4.24, h + 0.085, 1.05], [4.4, h + 0.085, 1.05], 0.007, 'steel', 8);
  for (const [t, m] of [[4.2, 'mark_b'], [4.29, 'panelw'], [4.38, 'mark_y']]) { F.tube([t + 0.02, h, 0.26], [t + 0.02, h + 0.14, 0.26], 0.032, m, 18); F.tube([t + 0.02, h + 0.14, 0.26], [t + 0.02, h + 0.17, 0.26], 0.03, 'dark', 16, {r2: 0.012}); F.tube([t + 0.02, h + 0.17, 0.26], [t + 0.02, h + 0.2, 0.26], 0.009, 'dark', 10); }

  // The board of tools: each on its own shadow.
  const B = BOARD, bd = 0.075;
  F.box(B.t0 - 0.03, B.t0 + B.w + 0.03, B.y0 - 0.03, B.y0 + B.h + 0.03, 0.02, bd - 0.008, 'dark', 0.008); F.box(B.t0, B.t0 + B.w, B.y0, B.y0 + B.h, 0.03, bd, 'board', 0.004);
  F.ink(B.t0 + B.w / 2, B.y0 + B.h / 2, bd, B.w, B.h, 'wall', shadowBoard, {ppm: 820, dens: 80});
  for (const q of TOOLS) if (!q.gone) for (const s of q.at) {
    const d = bd + 0.004;
    if (s.k === 'disc') F.tube([B.t0 + q.x + s.x, B.y0 + q.y + s.y, d], [B.t0 + q.x + s.x, B.y0 + q.y + s.y, d + s.th], s.r, s.mat, 22);
    else F.tilt(B.t0 + q.x + (s.x0 + s.x1) / 2, B.y0 + q.y + (s.y0 + s.y1) / 2, d + s.th / 2, s.w, Math.hypot(s.x1 - s.x0, s.y1 - s.y0), s.th, s.mat, {rz: Math.atan2(s.y1 - s.y0, s.x1 - s.x0) - Math.PI / 2, cut: s.cut});
  }
  // The lamp over the bench, on two arms from the wall.
  F.box(t0 + 0.1, t1 - 0.1, 2.3, 2.36, 0.5, 0.68, 'dark', 0.012); F.box(t0 + 0.14, t1 - 0.14, 2.292, 2.3, 0.53, 0.65, 'day', 0);
  for (const t of [t0 + 0.35, t1 - 0.35]) { F.box(t - 0.02, t + 0.02, 2.36, 2.4, 0.0, 0.62, 'panel', 0.004); F.box(t - 0.05, t + 0.05, 2.28, 2.48, 0.0, 0.05, 'dark', 0.008); }
  F.area((t0 + t1) / 2, 2.285, 0.59, [0, -1, 0], t1 - t0 - 0.3, 0.1, 0xfff4e4, 4.6, 150);
  // The arm that draws the fumes from the open body.
  F.tube([6.5, 3.5, 0.42], [6.5, 3.2, 0.5], 0.09, 'dark', 20); F.hose([[6.5, 3.24, 0.5], [6.5, 2.95, 0.66], [6.35, 2.75, 1.05], [6.0, 2.55, 1.3], [5.72, 2.2, 1.2], [5.56, 1.92, 0.92]], 0.062, 'rubber', 16, 0.05);
  for (const q of [[6.35, 2.75, 1.05], [6.0, 2.55, 1.3], [5.72, 2.2, 1.2]]) F.ball(q, 0.078, 'orange', 18);
  F.tube([5.56, 1.94, 0.93], [5.47, 1.76, 0.75], 0.07, 'panelw', 24, {r2: 0.15}); F.tube([5.472, 1.764, 0.754], [5.462, 1.744, 0.734], 0.152, 'dark', 24, {caps: false});
  // The screen with the step in hand.
  F.box(7.3, 7.98, 1.36, 1.82, 0.05, 0.1, 'dark', 0.014); F.box(7.6, 7.68, 1.5, 1.7, 0.0, 0.06, 'panel', 0.006); F.ink(7.64, 1.59, 0.1, 0.62, 0.4, 'wall', stepScreen, {ppm: 1100, glow: 1.1});
  // The mat under the feet, the stool.
  S.dens = 40;
  F.box(4.25, 6.95, 0, 0.012, 1.02, 1.92, 'rubber', 0.008);
  F.tube([6.62, 0, 1.45], [6.62, 0.05, 1.45], 0.21, 'dark', 24, {r2: 0.17}); F.tube([6.62, 0.05, 1.45], [6.62, 0.66, 1.45], 0.026, 'steel', 14, {caps: false}); F.tube([6.62, 0.66, 1.45], [6.62, 0.73, 1.45], 0.17, 'rubber', 26); F.tube([6.62, 0.64, 1.45], [6.62, 0.665, 1.45], 0.15, 'dark', 24);
}

/** A rack of four shelves; `fill(i, y)` puts things on them, the heavy ones low. */
export function rack(S, F, t0, t1, d0, d1, h, name, color, fill) {
  S.dens = 40;
  for (const t of [t0 + 0.025, t1 - 0.025]) for (const d of [d0 + 0.025, d1 - 0.025]) F.box(t - 0.025, t + 0.025, 0, h, d - 0.025, d + 0.025, 'panel', 0.004);
  [0.12, 0.62, 1.12, 1.62].map((y) => y * h / 2.05).forEach((y, i) => { F.box(t0, t1, y - 0.035, y, d0, d1, 'dark', 0.004); F.box(t0 + 0.05, t1 - 0.05, y - 0.03, y + 0.02, d1 - 0.004, d1 + 0.01, 'panelw', 0.003); fill(i, y); });
  F.box(t0, t1, h - 0.03, h, d0, d1, 'dark', 0.004); F.box(t0, t1, h, h + 0.2, d1 - 0.05, d1, 'dark', 0.008);
  F.ink((t0 + t1) / 2, h + 0.1, d1, t1 - t0 - 0.02, 0.17, 'wall', tag(name, color), {ppm: 500, glow: 0.35});
}

/** The power block as it travels: a body, four posts of its carrying frame, a handle (the game's own unit, .5 × .4 × .3 m). */
export function block(F, t, y, d) {
  const w = 0.5, h = 0.4, k = 0.3;
  F.box(t - w / 2, t + w / 2, y + 0.02, y + h - 0.02, d - k / 2, d + k / 2, 'unit', 0.02);
  for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) F.box(t + a * (w / 2 - 0.006) - 0.018, t + a * (w / 2 - 0.006) + 0.018, y, y + h, d + b * (k / 2 - 0.006) - 0.018, d + b * (k / 2 - 0.006) + 0.018, 'orange', 0.006);
  for (let i = 0; i < 7; i++) F.box(t - 0.17 + i * 0.045, t - 0.15 + i * 0.045, y + 0.07, y + 0.2, d + k / 2 - 0.004, d + k / 2 + 0.006, 'dark', 0.002);
  F.ink(t, y + 0.29, d + k / 2 + 0.0005, 0.34, 0.09, 'wall', tag('БП-4 · 38 КГ', '#1a1d20', null, 0.034), {ppm: 700});
  F.box(t - 0.09, t + 0.09, y + h - 0.02, y + h + 0.03, d - 0.012, d + 0.012, 'steel', 0.006);
}

function logistics(S, F) {
  S.dens = 40;
  // Left: what came in.
  rack(S, F, 0.35, 1.85, 0.1, 0.72, 1.95, 'ПРИНЯТО', INK.white, (i, y) => {
    if (i === 0) { block(F, 0.75, y, 0.42); block(F, 1.4, y, 0.42); }
    if (i === 1) { F.tube([0.6, y + 0.11, 0.42], [1.05, y + 0.11, 0.42], 0.1, 'pipe_wtr', 22); F.box(0.62, 1.03, y, y + 0.03, 0.32, 0.52, 'dark', 0.004); F.tube([0.52, y + 0.11, 0.42], [0.6, y + 0.11, 0.42], 0.05, 'steel', 16); F.box(1.25, 1.65, y, y + 0.22, 0.24, 0.62, 'mark_b', 0.016); F.box(1.27, 1.63, y + 0.21, y + 0.235, 0.26, 0.6, 'panel', 0.006); }
    if (i === 2) for (let k = 0; k < 4; k++) { const t = 0.55 + k * 0.33; F.box(t - 0.14, t + 0.14, y, y + 0.17, 0.3, 0.68, k === 1 ? 'panelw' : 'mark_b', 0.012); F.ink(t, y + 0.07, 0.68, 0.2, 0.06, 'wall', tag(['К-7', 'В-9', 'Н-2', 'ДТ-1'][k], '#15171a', '#e9e9e4'), {ppm: 600}); }
    if (i === 3) F.box(0.5, 1.0, y, y + 0.12, 0.25, 0.6, 'panelw', 0.012);
  });
  // The crane: what is heavier than a person may lift is carried by it, and its reach is on the floor.
  const c = [2.35, 0.42], a = 0.98, R = N.jibR.v, e = (r) => [c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r];
  F.box(c[0] - 0.24, c[0] + 0.24, 0, 0.03, c[1] - 0.24, c[1] + 0.24, 'orange', 0.004); for (const x of [-0.18, 0.18]) for (const z of [-0.18, 0.18]) F.tube([c[0] + x, 0.03, c[1] + z], [c[0] + x, 0.055, c[1] + z], 0.018, 'steel', 6);
  F.tube([c[0], 0, c[1]], [c[0], 3.32, c[1]], 0.085, 'orange', 26); for (let i = 0; i < 4; i++) { const q = i * Math.PI / 2; F.tilt(c[0] + Math.cos(q) * 0.13, 0.13, c[1] + Math.sin(q) * 0.13, 0.12, 0.2, 0.012, 'orange', {ry: -q, cut: 0.003}); }
  F.tube([c[0], 2.92, c[1]], [c[0], 3.18, c[1]], 0.115, 'dark', 26);
  const m = e(R / 2); F.tilt(m[0], 3.05, m[1], R, 0.14, 0.02, 'orange', {ry: -a, cut: 0.004}); for (const y of [2.98, 3.12]) F.tilt(m[0], y, m[1], R, 0.016, 0.1, 'orange', {ry: -a, cut: 0.003});
  { const q = e(R * 0.72); F.tube([c[0], 3.3, c[1]], [q[0], 3.13, q[1]], 0.016, 'steel', 10); }
  const hk = e(1.42); F.tilt(hk[0], 2.88, hk[1], 0.3, 0.16, 0.14, 'dark', {ry: -a, cut: 0.02}); F.tilt(hk[0], 2.88, hk[1], 0.2, 0.1, 0.145, 'orange', {ry: -a, cut: 0.01});
  F.tube([hk[0], 1.72, hk[1]], [hk[0], 2.82, hk[1]], 0.007, 'steel', 8, {caps: false}); F.box(hk[0] - 0.05, hk[0] + 0.05, 1.58, 1.74, hk[1] - 0.03, hk[1] + 0.03, 'mark_y', 0.012); F.tube([hk[0], 1.5, hk[1]], [hk[0], 1.58, hk[1]], 0.012, 'steel', 10);
  F.box(hk[0] - 0.2, hk[0] + 0.2, 1.46, 1.5, hk[1] - 0.03, hk[1] + 0.03, 'orange', 0.008); for (const s of [-0.17, 0.17]) F.tube([hk[0] + s, 1.32, hk[1]], [hk[0] + s, 1.47, hk[1]], 0.008, 'steel', 8);
  F.ink(3.2, 0, 3.72, 1.24, 0.17, 'floor', words('КРАН 125 КГ', 0.1, {color: INK.yellow}), {ppm: 300});
  // The trolley on its place: the paint keeps the place when it is away.
  const T = {t0: 2.65, t1: 3.75, d0: 1.28, d1: 1.94};
  F.corners(T.t0 - 0.08, T.t1 + 0.08, T.d0 - 0.08, T.d1 + 0.08, N.lineW.v, 0.24, 'mark_w');
  F.ink((T.t0 + T.t1) / 2, 0, T.d1 + 0.25, 1.1, 0.16, 'floor', words('ТЕЛЕЖКА', 0.1), {ppm: 320});
  F.box(T.t0, T.t1, 0.66, 0.7, T.d0, T.d1, 'panel', 0.008); F.box(T.t0 + 0.03, T.t1 - 0.03, 0.7, 0.708, T.d0 + 0.03, T.d1 - 0.03, 'rubber', 0.002); F.box(T.t0, T.t1, 0.2, 0.235, T.d0, T.d1, 'panel', 0.008);
  for (const t of [T.t0 + 0.05, T.t1 - 0.05]) for (const d of [T.d0 + 0.05, T.d1 - 0.05]) { F.box(t - 0.02, t + 0.02, 0.15, t < 3 ? 1.02 : 0.66, d - 0.02, d + 0.02, 'panel', 0.005); F.tube([t, 0.075, d - 0.02], [t, 0.075, d + 0.02], 0.075, 'rubber', 20); F.tube([t, 0.075, d - 0.022], [t, 0.075, d + 0.022], 0.04, 'steel', 16); }
  F.tube([T.t0 + 0.05, 1.02, T.d0 + 0.05], [T.t0 + 0.05, 1.02, T.d1 - 0.05], 0.016, 'orange', 12);
  block(F, 3.3, 0.708, 1.6); F.box(2.8, 3.0, 0.235, 0.42, 1.4, 1.8, 'mark_b', 0.012);
  // Lanes: in on the left, out on the right, with the way they go.
  for (const [a0, a1, up, s] of [[2.5, 2.5 + LANE, true, 'НА РЕМОНТ'], [9.6, 9.6 + LANE, false, 'НА СКЛАД']]) {
    const d0 = up ? 2.5 : 1.75; F.line(a0, a0 + N.lineW.v, d0, 7.9, 'mark_w'); F.line(a1 - N.lineW.v, a1, d0, 7.9, 'mark_w');
    for (const d of [4.6, 6.4]) F.ink((a0 + a1) / 2, 0, d, 0.5, 0.95, 'floor', arrow(INK.white, up ? -Math.PI / 2 : Math.PI / 2), {ppm: 200});
    F.ink((a0 + a1) / 2, 0, 7.5, 1.2, 0.2, 'floor', words(s, 0.11), {ppm: 300});
  }
  F.ink(6.3, 0, 6.6, 2.7, 0.7, 'floor', zone('Р-1', 'РАБОЧЕЕ МЕСТО'), {ppm: 200});
  // The crane's reach is laid last: its dashes give way to the lanes.
  { const P = new Paint(F), l = N.lineW.v; for (const [q, d] of [[2.5, 2.5], [2.5 + LANE - l, 2.5], [9.6, 1.75], [9.6 + LANE - l, 1.75]]) P.keep(q, d, q + l, 7.9); P.keep(2.58, 3.63, 3.82, 3.81); P.ring(c[0], c[1], R - 0.04, R + 0.04, 0.03, 1.72, 'mark_y', {dash: 0.32, gap: 0.16}); }
  // The place of work: a yellow line the trolleys do not cross.
  F.line(4.12, 9.4, 2.18, 2.255, 'mark_y'); F.line(4.12, 4.195, 1.1, 2.18, 'mark_y');
}

function stand(S, F) {
  S.dens = 40;
  const t0 = 8.15, t1 = 9.65, d1 = 1.1;
  F.box(t0, t1, 0.08, 0.86, 0.12, d1, 'panel', 0.02); F.box(t0 + 0.04, t1 - 0.04, 0, 0.08, 0.16, d1 - 0.06, 'dark', 0);
  for (const [a, b] of [[t0 + 0.03, 8.88], [8.92, t1 - 0.03]]) { F.box(a, b, 0.13, 0.82, d1 - 0.01, d1 + 0.012, 'panelw', 0.01); F.box(b - 0.1, b - 0.07, 0.42, 0.6, d1 + 0.01, d1 + 0.03, 'steel', 0.005); }
  // The chamber: a bright mouth with the unit under test on its slide.
  F.box(t0, t1, 0.86, 0.92, 0.12, d1 + 0.04, 'steel', 0.008); F.box(t0, t0 + 0.12, 0.92, 1.72, 0.12, d1, 'panel', 0.014); F.box(t1 - 0.42, t1, 0.92, 1.72, 0.12, d1, 'panel', 0.014); F.box(t0, t1, 0.92, 1.72, 0.1, 0.16, 'panelw', 0); F.box(t0, t1, 1.72, 2.05, 0.12, d1, 'panel', 0.02);
  F.box(t0 + 0.2, t1 - 0.5, 1.695, 1.715, 0.3, 0.9, 'cold', 0); F.area((t0 + t1) / 2 - 0.2, 1.68, 0.62, [0, -1, 0], 0.7, 0.5, 0xdcecff, 0.3);
  block(F, 8.72, 0.95, 0.62); F.box(8.42, 9.02, 0.92, 0.95, 0.4, 0.86, 'orange', 0.004);
  F.hose([[9.0, 1.2, 0.5], [9.1, 1.28, 0.42], [9.16, 1.4, 0.3], [9.18, 1.5, 0.18]], 0.012, 'mark_r', 8, 0.05); F.hose([[9.0, 1.12, 0.56], [9.12, 1.14, 0.46], [9.17, 1.2, 0.3], [9.18, 1.3, 0.18]], 0.012, 'black', 8, 0.05);
  F.box(t1 - 0.36, t1 - 0.06, 1.42, 1.66, d1 - 0.004, d1 + 0.008, 'black', 0.004); F.ink(t1 - 0.21, 1.54, d1 + 0.008, 0.27, 0.2, 'wall', testScreen, {ppm: 1200, glow: 1.0});
  ['mark_g', 'mark_y', 'mark_r'].forEach((m, i) => F.tube([t1 - 0.3 + i * 0.09, 1.3, d1], [t1 - 0.3 + i * 0.09, 1.3, d1 + 0.022], 0.022, m, 18)); F.box(t1 - 0.36, t1 - 0.06, 1.0, 1.2, d1 - 0.002, d1 + 0.006, 'dark', 0.003);
  F.tube([t1 - 0.2, 2.05, 0.5], [t1 - 0.2, 2.12, 0.5], 0.02, 'dark', 12); ['green', 'mark_y', 'mark_r'].forEach((m, i) => F.tube([t1 - 0.2, 2.12 + i * 0.075, 0.5], [t1 - 0.2, 2.19 + i * 0.075, 0.5], 0.032, m, 18));
  F.ink((t0 + t1) / 2, 1.885, d1, 1.2, 0.16, 'wall', tag('ИСПЫТАНИЕ', INK.white, null, 0.085), {ppm: 400});
  F.corners(t0, t1, 1.14, 2.1, N.lineW.v, 0.22, 'mark_w');
  // What failed goes to a red box, never back to the bench.
  F.box(10.05, 10.75, 0.0, 0.72, 0.14, 0.74, 'mark_r', 0.02); F.box(10.09, 10.71, 0.62, 0.725, 0.18, 0.7, 'dark', 0); for (const d of [0.12, 0.7]) F.box(10.03, 10.77, 0.68, 0.75, d, d + 0.06, 'mark_r', 0.01);
  F.box(10.2, 10.42, 0.6, 0.8, 0.3, 0.55, 'unit', 0.012); F.ink(10.4, 0.36, 0.74, 0.56, 0.2, 'wall', tag('БРАК', INK.white, null, 0.12), {ppm: 400}); F.frameLine(9.98, 10.82, 0.03, 0.84, N.lineW.v, 'mark_r');
  // Right wall: what is ready, next to the store.
  const R = F.sub(W - WALL, 0, 0, 'right');
  rack(S, R, 2.4, 4.6, 0.06, 0.68, 1.95, 'ГОТОВО', '#7fe0a4', (i, y) => {
    if (i === 0) for (const t of [2.85, 4.2]) block(R, t, y, 0.38);
    if (i === 1) { block(R, 2.85, y, 0.38); R.box(3.35, 3.85, y, y + 0.24, 0.2, 0.56, 'mark_b', 0.016); R.box(3.37, 3.83, y + 0.23, y + 0.255, 0.22, 0.54, 'panel', 0.006); }
    if (i === 2) for (const k of [0, 1, 2, 4]) R.box(2.49 + k * 0.4, 2.81 + k * 0.4, y, y + 0.18, 0.26, 0.64, k % 2 ? 'mark_b' : 'panelw', 0.012);
  });
}

function safety(S, F) {
  S.dens = 36;
  const L = F.sub(WALL, D, 0, 'left'), R = F.sub(W - WALL, -0.55, 0, 'right');
  // The switchboard: the floor before it stays empty, and says why.
  const e0 = D - 5.3, e1 = D - 4.2, m = (e0 + e1) / 2;
  L.box(e0, e1, 0.1, 2.05, 0, 0.42, 'panel', 0.016); L.box(e0 + 0.02, m - 0.004, 0.14, 2.01, 0.41, 0.436, 'panelw', 0.01); L.box(m + 0.004, e1 - 0.02, 0.14, 2.01, 0.41, 0.436, 'panelw', 0.01); L.box(e0, e1, 0, 0.1, 0.02, 0.38, 'dark', 0);
  L.box(m - 0.07, m - 0.045, 0.95, 1.2, 0.43, 0.455, 'dark', 0.006); L.ink(e0 + 0.28, 1.62, 0.436, 0.24, 0.21, 'wall', volt, {ppm: 600}); L.ink(e1 - 0.28, 1.62, 0.436, 0.36, 0.14, 'wall', tag(['ЩИТ Р', '400 В'], '#1a1d20'), {ppm: 600});
  for (let i = 0; i < 4; i++) L.box(e1 - 0.42, e1 - 0.12, 0.4 + i * 0.04, 0.415 + i * 0.04, 0.434, 0.44, 'dark', 0);
  for (const t of [e0 + 0.3, e0 + 0.5]) L.tube([t, 2.05, 0.2], [t, H, 0.2], 0.04, 'steel', 14, {caps: false});
  F.ink(1.5, 0, 4.75, 1.1, N.panelClear.v - 0.06, [[0, 0, 1], [1, 0, 0]], keepClear(INK.yellow, ['НЕ СТАВИТЬ', 'ЩИТ 400 В'], 0.13, 0.2), {ppm: 220});
  // The queue of the day, where the next unit is taken from.
  L.box(5.0, 6.9, 1.2, 2.36, 0.02, 0.05, 'dark', 0.01); L.ink(5.95, 1.78, 0.05, 1.8, 1.06, 'wall', kanban, {ppm: 620, glow: 0.25});
  // The fire point at the mouth.
  R.box(7.0, 7.62, 0.45, 2.3, 0.02, 0.045, 'mark_r', 0.012); R.tube([7.2, 0.62, 0.16], [7.2, 1.12, 0.16], 0.085, 'mark_r', 24); R.ball([7.2, 1.12, 0.16], 0.085, 'mark_r', 20); R.tube([7.2, 1.18, 0.16], [7.2, 1.27, 0.16], 0.026, 'dark', 14); R.box(7.13, 7.27, 1.26, 1.29, 0.13, 0.27, 'dark', 0.006);
  R.hose([[7.22, 1.24, 0.18], [7.32, 1.22, 0.22], [7.34, 1.0, 0.24], [7.31, 0.8, 0.2]], 0.014, 'black', 8, 0.05); R.tube([7.2, 0.86, 0.16], [7.2, 1.02, 0.16], 0.0865, 'panelw', 24, {caps: false}); R.box(7.4, 7.56, 1.3, 1.5, 0.045, 0.09, 'mark_r', 0.01); R.tube([7.48, 1.4, 0.09], [7.48, 1.4, 0.1], 0.035, 'panelw', 18);
  R.ink(7.31, 2.02, 0.045, 0.5, 0.42, 'wall', flame, {ppm: 400});
  F.ink(W - 0.54, 0, 6.76, 0.62, 0.8, [[0, 0, -1], [-1, 0, 0]], keepClear(INK.red, null, 0, 0.14), {ppm: 260});
}

/** The drawing over the scene: what was counted, and from what. */
function sheet(S, F) {
  const b = BENCH, c = N.panelClear.v;
  F.dim([b.t0, b.h, b.d1 + 0.15], [b.t1, b.h, b.d1 + 0.15], 'benchL').dim([b.t0 - 0.12, 0, b.d1], [b.t0 - 0.12, b.h, b.d1], 'benchH').dim([7.25, 0, b.d1], [7.25, 0, b.d1 + N.standDepth.v], 'standDepth').dim([8.0, b.h, 0.95], [8.0, N.reachTop.v, 0.95], 'reachTop');
  F.dim([2.5, 0, 5.5], [2.5 + LANE, 0, 5.5], 'people').dim([0.44, 0, 5.45], [0.44 + c, 0, 5.45], 'panelClear').dim([0, 0, 7.95], [W, 0, 7.95], 'module').dim([2.35, 0.01, 0.42], [2.35 + N.jibR.v * Math.cos(1.5), 0.01, 0.42 + N.jibR.v * Math.sin(1.5)], 'jibR');
  F.zone('hands', 'РУКИ, ЧАСТО', 4.7, 6.5, 0.3, 0.92, {y0: b.h, y1: N.reachEasy.v, why: 'reachEasy', label: [4.35, 1.3, 0.9]}).zone('hands2', 'РУКИ, РЕДКО', 4.35, 6.85, 0.05, 0.92, {y0: b.h, y1: N.reachTop.v, why: 'reachTop', label: [4.7, 2.2, 0.9]});
  F.zone('body', 'ЧЕЛОВЕК', 4.6, 6.6, b.d1, b.d1 + N.standDepth.v, {y1: 1.95, why: 'standDepth', label: [6.6, 0.12, 1.92]}).zone('clear', 'ПУСТО', 0.44, 0.44 + c, 4.2, 5.3, {y1: 2.05, why: 'panelClear'}).zone('clear', 'ПУСТО', 11.15, 11.95, 6.45, 7.07, {y1: 2.0, why: 'fire'});
  F.zone('people', 'ПРОХОД', 4.2, 9.4, 2.3, 2.3 + N.people.v, {why: 'people'});
  F.flow('unit', 'узел', [[3.2, 0.02, 9.5], [3.2, 0.02, 2.3], [3.2, 0.9, 1.6], [3.3, 1.9, 1.5], [4.6, 1.9, 0.8], [5.4, 1.0, 0.52], [7.0, 1.0, 0.52], [8.7, 1.0, 0.62], [9.2, 1.0, 1.35], [10.3, 0.02, 2.0], [10.3, 0.02, 3.4], [11.5, 0.6, 3.5]], 8);
  F.flow('waste', 'брак', [[9.2, 1.0, 1.2], [9.9, 0.9, 1.1], [10.4, 0.8, 0.5]], 1);
}

export function shop(S, F) {
  S.dens = 26;
  F.box(0, W, -0.4, 0, 0, D, 'floor_shop', 0);
  walls(S, F); ceiling(S, F); bench(S, F); logistics(S, F); stand(S, F); safety(S, F); sheet(S, F);
  S.dens = 26;
  for (const [t, d] of [[1.5, 2.5], [5.6, 1.4], [8.8, 2.2], [3.2, 5], [6, 4.4], [10, 5], [6, 7], [2, 7.4], [10.5, 7.4]]) F.probe(t, 1.15, d);
  F.lamp(5.6, 2.1, 1.4, 0xfff0dc, 2, 5).lamp(3, 3.6, 4.6, 0xfff0dc, 7, 9).lamp(9, 3.6, 4.6, 0xfff0dc, 7, 9);
}
