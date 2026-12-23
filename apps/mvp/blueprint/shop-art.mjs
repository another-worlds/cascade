// What is drawn on the repair shop's surfaces: the shadows of the tools, the
// drawing on the bench mat, the board of jobs, the screens. The tools and the
// parts of the unit are given once here: the thing and its outline come from
// the same numbers (shop.mjs builds the things).
import {INK} from './pen.mjs';

const bar = (x0, y0, x1, y1, w, th, mat, cut = 0.004) => ({k: 'bar', x0, y0, x1, y1, w, th, mat, cut});
const disc = (x, y, r, th, mat) => ({k: 'disc', x, y, r, th, mat});
const wrench = (L, q = 1) => [bar(0, -L / 2 + 0.02, 0, L / 2 - 0.03, 0.016 * q, 0.008, 'steel'), disc(0, -L / 2 + 0.018, 0.02 * q, 0.012, 'steel'), disc(0, -L / 2 + 0.018, 0.011 * q, 0.0125, 'black'),
  bar(-0.012 * q, L / 2 - 0.036, -0.019 * q, L / 2, 0.013 * q, 0.012, 'steel'), bar(0.012 * q, L / 2 - 0.036, 0.019 * q, L / 2, 0.013 * q, 0.012, 'steel')];
const driver = (c, L = 0.22) => [bar(0, L / 2 - 0.1, 0, L / 2, 0.03, 0.03, c, 0.008), bar(0, L / 2 - 0.115, 0, L / 2 - 0.1, 0.016, 0.016, 'steel'), bar(0, -L / 2, 0, L / 2 - 0.115, 0.007, 0.007, 'steel', 0.001)];

/** The board over the bench, m: its left edge and foot in the shop's frame, its size. */
export const BOARD = {t0: 4.35, y0: 1.26, w: 2.5, h: 0.92};
/** x, y: the middle of the tool on the board, from its left foot. `gone`: somebody has it in hand. */
export const TOOLS = [
  ...[0.30, 0.265, 0.235, 0.205, 0.18].map((L, i) => ({id: `ключ ${[24, 19, 16, 13, 10][i]}`, x: 0.12 + i * 0.075, y: 0.70, at: wrench(L, 1.25 - i * 0.1)})),
  ...['orange', 'mark_y', 'mark_b', 'mark_r'].map((c, i) => ({id: `отвёртка ${i + 1}`, x: 0.13 + i * 0.075, y: 0.24, at: driver(c, 0.23 - i * 0.012)})),
  {id: 'гайковёрт', x: 0.68, y: 0.66, at: [bar(-0.05, 0.06, 0.09, 0.06, 0.066, 0.06, 'dark', 0.012), bar(0.09, 0.06, 0.125, 0.06, 0.044, 0.045, 'orange', 0.01), bar(0.125, 0.06, 0.165, 0.06, 0.02, 0.02, 'steel', 0.004), bar(-0.02, 0.035, -0.045, -0.09, 0.042, 0.045, 'dark', 0.01), bar(-0.085, -0.108, 0.02, -0.108, 0.048, 0.062, 'orange', 0.012)]},
  {id: 'клещи', x: 0.56, y: 0.24, at: [bar(-0.014, 0.0, -0.036, -0.13, 0.018, 0.02, 'mark_b', 0.006), bar(0.014, 0.0, 0.036, -0.13, 0.018, 0.02, 'mark_b', 0.006), disc(0, 0.012, 0.022, 0.016, 'steel'), bar(-0.007, 0.02, -0.003, 0.085, 0.017, 0.014, 'steel'), bar(0.007, 0.02, 0.003, 0.085, 0.017, 0.014, 'steel')]},
  {id: 'мультиметр', x: 0.79, y: 0.23, at: [bar(0, -0.09, 0, 0.09, 0.1, 0.04, 'mark_y', 0.012), bar(0, 0.025, 0, 0.072, 0.074, 0.042, 'black', 0.004), disc(0, -0.03, 0.026, 0.048, 'dark')]},
  {id: 'динамометрический ключ', x: 1.02, y: 0.5, gone: true, at: [bar(0, -0.27, 0, -0.12, 0.034, 0.03, 'dark', 0.01), bar(0, -0.12, 0, 0.23, 0.02, 0.018, 'steel', 0.004), disc(0, 0.25, 0.032, 0.028, 'steel')]},
  {id: 'киянка', x: 1.2, y: 0.52, at: [bar(0, -0.2, 0, 0.12, 0.028, 0.026, 'wood', 0.008), bar(-0.075, 0.16, 0.075, 0.16, 0.075, 0.07, 'rubber', 0.014)]},
  {id: 'линейка 500', x: 1.62, y: 0.8, at: [bar(-0.25, 0, 0.25, 0, 0.036, 0.004, 'steel', 0.001)]},
  {id: 'штангенциркуль', x: 1.52, y: 0.62, at: [bar(-0.14, 0, 0.14, 0, 0.016, 0.006, 'steel', 0.001), bar(-0.134, 0.028, -0.134, -0.06, 0.013, 0.007, 'steel', 0.001), bar(-0.06, 0.028, -0.06, -0.06, 0.013, 0.007, 'steel', 0.001), bar(-0.075, 0, 0.0, 0, 0.034, 0.012, 'dark', 0.003)]},
  {id: 'фонарь', x: 1.52, y: 0.42, at: [bar(-0.09, 0, 0.055, 0, 0.034, 0.034, 'dark', 0.008), bar(0.055, 0, 0.095, 0, 0.05, 0.046, 'orange', 0.01)]},
  {id: 'съёмник', x: 1.78, y: 0.52, at: [bar(-0.075, 0.075, 0.075, 0.075, 0.026, 0.026, 'orange', 0.006), bar(-0.066, 0.075, -0.05, -0.085, 0.016, 0.018, 'steel'), bar(0.066, 0.075, 0.05, -0.085, 0.016, 0.018, 'steel'), bar(0, -0.03, 0, 0.13, 0.014, 0.014, 'steel')]},
  {id: 'вакуумный захват', x: 1.41, y: 0.2, at: [disc(-0.07, 0, 0.052, 0.03, 'rubber'), disc(0.07, 0, 0.052, 0.03, 'rubber'), bar(-0.09, 0, 0.09, 0, 0.03, 0.05, 'orange', 0.01)]},
  {id: 'лента', x: 1.68, y: 0.2, at: [disc(0, 0, 0.055, 0.045, 'mark_y'), disc(0, 0, 0.032, 0.046, 'dark')]},
  {id: 'лента красная', x: 1.82, y: 0.2, at: [disc(0, 0, 0.055, 0.045, 'mark_r'), disc(0, 0, 0.032, 0.046, 'dark')]},
  ...[0, 1, 2, 3, 4, 5].map((i) => ({id: `головка ${8 + i * 3}`, x: 2.0 + (i % 3) * 0.075, y: 0.24 - Math.floor(i / 3) * 0.085, at: [disc(0, 0, 0.016 + i * 0.0022, 0.05, 'steel'), disc(0, 0, 0.009 + i * 0.0018, 0.051, 'black')]})),
  {id: 'труборез', x: 2.08, y: 0.66, at: [bar(0, -0.16, 0, 0.05, 0.03, 0.028, 'mark_r', 0.008), disc(0.012, 0.085, 0.05, 0.03, 'steel'), disc(0.03, 0.09, 0.024, 0.031, 'black')]},
  {id: 'термофен', x: 2.32, y: 0.62, at: [bar(-0.075, 0.07, 0.05, 0.07, 0.062, 0.06, 'panelw', 0.014), bar(-0.12, 0.07, -0.075, 0.07, 0.036, 0.036, 'steel', 0.006), bar(0.03, 0.05, 0.048, -0.1, 0.04, 0.04, 'panelw', 0.012)]},
  {id: 'щуп', x: 2.34, y: 0.25, at: [bar(0, -0.1, 0, 0.02, 0.022, 0.02, 'mark_r', 0.005), bar(0, 0.02, 0, 0.1, 0.006, 0.006, 'steel', 0.001)]},
];

/** The mat on the bench, m. */
export const MAT = {t0: 4.55, d0: 0.2, w: 2.1, h: 0.66};
/** The unit under repair, taken apart in the order of its drawing: where each part lies on the mat, from its left far corner. */
export const PARTS = [
  {n: 1, name: 'КРЫШКА', x: 0.27, y: 0.31, w: 0.42, h: 0.30},
  {n: 2, name: 'КОРПУС', x: 0.83, y: 0.32, w: 0.50, h: 0.36},
  {n: 3, name: 'ЯЧЕЙКИ', x: 1.30, y: 0.315, w: 0.30, h: 0.27, gone: true},
  {n: 4, name: 'ПЛАТА', x: 1.655, y: 0.2, w: 0.26, h: 0.17},
  {n: 5, name: 'ВЕНТИЛЯТОР', x: 1.60, y: 0.455, r: 0.078},
  {n: 6, name: 'РАЗЪЁМЫ', x: 1.82, y: 0.43, w: 0.12, h: 0.07},
  {n: 7, name: 'КРЕПЁЖ', x: 1.96, y: 0.31, r: 0.062},
];

export function shadowBoard(p, w, h) {
  p.fill(0, 0, w, h, '#23282d');
  const out = (tool, grow, color) => {
    for (const q of tool.at) {
      const X = (x) => tool.x + x, Y = (y) => h - (tool.y + y);
      if (q.k === 'disc') { p.circle(X(q.x), Y(q.y), q.r + grow, 0, color, {fill: color}); continue; }
      const L = Math.hypot(q.x1 - q.x0, q.y1 - q.y0) || 1, ux = (q.x1 - q.x0) / L, uy = (q.y1 - q.y0) / L, a = q.w / 2 + grow;
      const P = (s, e) => { const x = s < 0 ? q.x0 - ux * grow : q.x1 + ux * grow, y = s < 0 ? q.y0 - uy * grow : q.y1 + uy * grow; return [X(x - uy * a * e), Y(y + ux * a * e)]; };
      p.poly([P(-1, -1), P(1, -1), P(1, 1), P(-1, 1)], color);
    }
  };
  // Every tool has its outline; the one that is out shows as a full bright shape.
  for (const q of TOOLS) out(q, 0.0135, q.gone ? INK.yellow : '#aeb6bb');
  for (const q of TOOLS) if (!q.gone) out(q, 0.0095, '#23282d');
  p.text(w - 0.03, 0.035, `ЩИТ Р-1 · ${TOOLS.length} МЕСТ`, 0.018, {align: 'right', color: INK.grey, weight: 400, track: 0.06});
  p.text(1.02 + 0.055, h - 0.5, 'НА РУКАХ', 0.018, {align: 'center', color: INK.yellow, weight: 500, turn: -Math.PI / 2});
}

/** The mat is the drawing of the unit, one to one. */
export function benchMat(p, w, h) {
  const L = '#8ec9ff', S = 'rgba(142,201,255,.42)', faint = 'rgba(142,201,255,.13)';
  p.fill(0, 0, w, h, '#0d2a44', 0.012);
  for (let x = 0.05; x < w; x += 0.05) p.line([[x, 0], [x, h]], 0.0007, faint);
  for (let y = 0.05; y < h; y += 0.05) p.line([[0, y], [w, y]], 0.0007, faint);
  p.rect(0.012, 0.012, w - 0.024, h - 0.024, 0.0016, S);
  p.line([[0.05, 0.335], [w - 0.05, 0.335]], 0.0011, S, {dash: [0.03, 0.006, 0.004, 0.006]});
  for (const q of PARTS) {
    const c = q.gone ? INK.yellow : L, g = 0.014;
    if (q.r) p.circle(q.x, q.y, q.r + g, 0.0024, c); else p.rect(q.x - q.w / 2 - g, q.y - q.h / 2 - g, q.w + 2 * g, q.h + 2 * g, 0.0024, c, {r: 0.008});
    const top = q.y - (q.r ?? q.h / 2) - g, lx = q.x - (q.r ?? q.w / 2) - g;
    p.circle(lx + 0.016, top - 0.026, 0.014, 0.0016, c); p.text(lx + 0.016, top - 0.026, String(q.n), 0.0135, {align: 'center', color: c});
    p.text(lx + 0.038, top - 0.026, q.name, 0.0125, {color: c, weight: 500, track: 0.05});
  }
  // The cells: four places, one still empty.
  for (let i = 0; i < 4; i++) p.rect(1.165 + i * 0.07, 0.195, 0.06, 0.24, 0.0018, i === 2 ? INK.yellow : L, {r: 0.006, dash: i === 2 ? [0.012, 0.008] : null});
  p.text(1.335, 0.315, 'СО СКЛАДА 14:20', 0.0135, {align: 'center', color: INK.yellow, turn: -Math.PI / 2, weight: 500});
  for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; p.circle(1.96 + Math.cos(a) * 0.04, 0.31 + Math.sin(a) * 0.04, 0.0085, 0.0012, L); }
  p.dim([0.58, 0.565], [1.08, 0.565], '500', 0.013, S); p.dim([0.06, 0.565], [0.48, 0.565], '420', 0.013, S); p.dim([1.15, 0.565], [1.45, 0.565], '300', 0.013, S);
  p.text(w - 0.035, h - 0.054, 'БЛОК ПИТАНИЯ БП-4', 0.019, {align: 'right', color: L, weight: 600, track: 0.04});
  p.text(w - 0.035, h - 0.028, 'М 1:1 · РАЗБОРКА СЛЕВА НАПРАВО', 0.0115, {align: 'right', color: S, weight: 400, track: 0.04});
  for (let i = 0; i <= 50; i++) p.line([[0.05 + i * 0.01, h - 0.02], [0.05 + i * 0.01, h - (i % 10 ? 0.026 : 0.034)]], 0.0008, S);
}

export function kanban(p, w, h) {
  const cols = ['ПРИНЯТО', 'В РАБОТЕ', 'СТЕНД', 'ГОТОВО'], cw = (w - 0.06) / 4, tint = ['#c9ced1', '#f2b21c', '#7fc1ff', '#62c98a'];
  const jobs = [[['БП-4', 'борт 217'], ['НАСОС Н-2', 'борт 340'], ['ВЕНТИЛЬ В-9', 'борт 118']], [['БП-4', 'борт 205']], [['КЛАПАН К-7', 'борт 340']], [['БП-4', 'борт 199'], ['НАСОС Н-2', 'склад']]];
  p.fill(0, 0, w, h, '#1b2025');
  p.text(0.04, 0.06, 'ДОСКА РАБОТ · Р-1', 0.034, {color: INK.white, track: 0.04}); p.text(w - 0.04, 0.06, 'НОРМА 4 УЗЛА В СМЕНУ', 0.02, {color: INK.grey, align: 'right', weight: 400});
  cols.forEach((c, i) => {
    const x = 0.03 + i * cw; p.fill(x + 0.008, 0.115, cw - 0.016, h - 0.14, '#262c32', 0.01); p.text(x + cw / 2, 0.15, c, 0.022, {align: 'center', color: INK.grey, track: 0.05});
    jobs[i].forEach(([a, b], k) => { const y = 0.19 + k * 0.17; p.fill(x + 0.025, y, cw - 0.05, 0.145, tint[i], 0.008); p.text(x + 0.04, y + 0.045, a, 0.026, {color: '#14181b', max: cw - 0.08}); p.text(x + 0.04, y + 0.1, b, 0.02, {color: '#3a4046', weight: 400, max: cw - 0.08}); });
  });
}

/** The screen beside the bench: the unit pulled apart along its axis, and the step in hand. */
export function stepScreen(p, w, h) {
  const L = '#9fd8ff';
  p.fill(0, 0, w, h, '#071521');
  const q = (x, y, z) => [w * 0.52 + (x - z) * 0.62, h * 0.6 + (x + z) * 0.3 - y * 0.72];
  const slab = (x, y, z, a, b, c, col) => {
    const P = [[0, 0, 0], [a, 0, 0], [a, 0, c], [0, 0, c], [0, b, 0], [a, b, 0], [a, b, c], [0, b, c]].map(([i, j, k]) => q(x + i, y + j, z + k));
    for (const f of [[4, 5, 6, 7], [2, 3, 7, 6], [1, 2, 6, 5]]) p.poly(f.map((i) => P[i]), 'rgba(20,60,96,.8)').line(f.map((i) => P[i]), 0.0018, col, {close: true});
  };
  slab(-0.13, -0.13, -0.09, 0.26, 0.07, 0.18, L);
  for (let i = 0; i < 4; i++) slab(-0.12 + i * 0.063, -0.03, -0.07, 0.05, 0.05, 0.14, i === 2 ? INK.yellow : L);
  slab(-0.1, 0.06, -0.06, 0.2, 0.012, 0.12, L); slab(-0.13, 0.12, -0.09, 0.26, 0.016, 0.18, L);
  p.line([q(0, -0.16, 0), q(0, 0.2, 0)], 0.0012, 'rgba(159,216,255,.5)', {dash: [0.012, 0.004, 0.002, 0.004]});
  p.text(0.02, 0.03, 'БП-4 · БОРТ 205', 0.018, {color: L}); p.text(0.02, 0.06, 'ШАГ 3 ИЗ 7 · ЯЧЕЙКИ', 0.014, {color: INK.yellow, weight: 500});
  p.text(0.02, h - 0.022, '9 Н·м, крест-накрест', 0.012, {color: '#7fa8c4', weight: 400}); p.fill(w - 0.14, h - 0.027, 0.12, 0.009, '#1d4a6d'); p.fill(w - 0.14, h - 0.027, 0.051, 0.009, INK.yellow);
}

/** The test stand's own screen: pressure held against the line it must reach. */
export function testScreen(p, w, h) {
  p.fill(0, 0, w, h, '#06141c'); p.text(0.012, 0.026, 'БП-4 · 400 В', 0.016, {color: '#8fe0b0'});
  p.line(Array.from({length: 40}, (_, i) => [0.015 + i * 0.0062, h * 0.82 - (h * 0.5) * (1 - Math.exp(-i / 7)) + Math.sin(i * 1.7) * 0.002]), 0.0026, '#62c98a');
  p.line([[0.015, h * 0.28], [w - 0.012, h * 0.28]], 0.0014, INK.yellow, {dash: [0.01, 0.006]});
}

export function volt(p, w, h) {
  p.poly([[w / 2, 0.005], [w - 0.005, h - 0.01], [0.005, h - 0.01]], INK.black); p.poly([[w / 2, 0.03], [w - 0.028, h - 0.024], [0.028, h - 0.024]], INK.yellow);
  p.poly([[w * 0.54, h * 0.32], [w * 0.4, h * 0.64], [w * 0.5, h * 0.64], [w * 0.45, h * 0.86], [w * 0.61, h * 0.54], [w * 0.51, h * 0.54]], INK.black);
}
export function flame(p, w, h) { p.text(w / 2, h * 0.24, 'ОГОНЬ', 0.075, {align: 'center'}); p.poly([[w * 0.5, h * 0.42], [w * 0.68, h * 0.7], [w * 0.6, h * 0.96], [w * 0.4, h * 0.96], [w * 0.32, h * 0.7]], INK.white); }
/** The level of one metre over the clean floor, as builders draw it. */
export function level(p, w, h) { p.line([[0.02, h * 0.86], [w - 0.02, h * 0.86]], 0.004, INK.blue); p.poly([[0.05, h * 0.86], [0.03, h * 0.5], [0.07, h * 0.5]], INK.blue); p.text(0.1, h * 0.42, '+1,000', 0.032, {color: INK.blue, weight: 500}); }
