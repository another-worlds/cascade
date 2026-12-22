// «Ретранслятор»: nobody lives here. A lattice of forty metres stands on a
// steel deck, lamps at its foot throw their light up into it, red beacons
// climb it one after another. A cabinet hums, a row of panels follows the sun.
import {standard, ground, bay, facing, rail, cable, bulkhead, clutter, bottle, WARM, COLD, RED, CYAN} from './common.mjs';
import {rock, scatter} from './field.mjs';

export function relay(B, P) {
  const S = Object.fromEntries(P.spots.map((s) => [s.id, s])), Q = Object.fromEntries(P.solids.map((s) => [s.id, s])), T = P.decor.find((d) => d.kind === 'lattice');
  const DARK = 'graphite', LEG = ['wall', {color: [.50, .47, .41], rough: 0.5}], ORANGE = ['orange', {tint: 0.9}];
  B.rugs = [[-6, -6, 6, 6.5, 'grate']];
  B.haze = [0.06, 0.07, 0.08, 0.002]; B.low = [0.06, 0.058, 0.054]; B.sky = [0.024, 0.026, 0.034];

  // ----- the mast: bands of white and orange, cross braces
  B.part('far', {sun: 1, cast: true, far: true, grid: 1.6});
  const y0 = T.y, H = T.h, half = (y) => { const t = Math.min(1, Math.max(0, (y - y0) / (H - y0))); return T.w0 / 2 + (T.w1 / 2 - T.w0 / 2) * (1 - (1 - t) ** 1.35); }, N = 14, ys = Array.from({length: N + 1}, (_, i) => y0 + (H - y0) * (1 - (1 - i / N) ** 1.22));
  const at = (i, k) => { const h = half(ys[i]), c = [[-1, -1], [1, -1], [1, 1], [-1, 1]][k % 4]; return [T.x + c[0] * h, ys[i], T.z + c[1] * h]; };
  for (let i = 0; i < N; i++) {
    const m = Math.floor(i / 2) % 2 ? ORANGE : LEG;
    for (let k = 0; k < 4; k++) {
      B.tube(m, at(i, k), at(i + 1, k), 0.12 - i * 0.004, {n: 6, caps: false, grid: 1.4});
      B.tube(m, at(i + 1, k), at(i + 1, k + 1), 0.05, {n: 5, caps: false});
      B.tube(m, at(i, k), at(i + 1, k + 1), 0.04, {n: 5, caps: false}); B.tube(m, at(i, k + 1), at(i + 1, k), 0.04, {n: 5, caps: false});
    }
  }
  for (const [x, z] of [[-2.6, -2.6], [2.6, -2.6], [2.6, 2.6], [-2.6, 2.6]]) { B.box('concrete', [x - 0.55, 0.3, z - 0.55], [x + 0.55, 1.0, z + 0.55], {cut: 0.08}); B.box(DARK, [x - 0.3, 1.0, z - 0.3], [x + 0.3, 1.12, z + 0.3], {cut: 0.02}); }
  // The ladder inside, two small floors, drums and dishes.
  for (const k of [-0.2, 0.2]) B.tube('yellow', [k, 2.4, -0.4], [k, H - 1.5, -0.4], 0.022, {n: 5, caps: false, grid: 3}); for (let y = 2.6; y < H - 1.6; y += 0.4) B.tube('yellow', [-0.2, y, -0.4], [0.2, y, -0.4], 0.012, {n: 4, caps: false, grid: 9});
  for (const y of [ys[6], ys[10]]) { const h = half(y) + 0.5; B.box('grate', [-h, y - 0.03, -h], [h, y + 0.03, h], {cut: 0, grid: 1}); for (const [a, b] of [[[-h, -h], [h, -h]], [[h, -h], [h, h]], [[h, h], [-h, h]], [[-h, h], [-h, -h]]]) B.tube('yellow', [a[0], y + 1, a[1]], [b[0], y + 1, b[1]], 0.02, {n: 5, caps: false}); for (const [x, z] of [[-h, -h], [h, -h], [h, h], [-h, h]]) B.tube('yellow', [x, y, z], [x, y + 1, z], 0.02, {n: 5, caps: false}); }
  for (const [y, yaw, r] of T.dishes) { const h = half(y), a = yaw * Math.PI / 180, d = [-Math.sin(a), -Math.cos(a)], c = [d[0] * (h + 0.55), y, d[1] * (h + 0.55)]; B.tube(DARK, [d[0] * h * 0.6, y, d[1] * h * 0.6], c, 0.09, {n: 7}); B.at(c, yaw, () => { B.sheet('white', 26, 6, (u, v) => { const t = u * Math.PI * 2, q = r * (1 - v); return [Math.sin(t) * q, Math.cos(t) * q, -0.34 * r * (1 - v) ** 2]; }, {two: true}); B.tube(DARK, [0, 0, 0.0], [0, 0, 0.3], 0.13, {n: 9}); for (let i = 0; i < 3; i++) { const t = i * 2.094; B.tube(DARK, [Math.sin(t) * r * 0.9, Math.cos(t) * r * 0.9, -0.28 * r], [0, 0, -r * 0.85], 0.02, {n: 4, caps: false}); } B.box('red', [-0.06, -0.06, -r * 0.85 - 0.1], [0.06, 0.06, -r * 0.85], {cut: 0.01}); }); }
  for (const [y, yaw] of [[22, 100], [29, 10], [35, 230]]) { const h = half(y), a = yaw * Math.PI / 180, d = [-Math.sin(a), -Math.cos(a)]; B.at([d[0] * (h + 0.35), y, d[1] * (h + 0.35)], yaw, () => B.box('white', [-0.18, -0.9, -0.1], [0.18, 0.9, 0.08], {cut: 0.05})); }
  B.tube('white', [0, H - 0.3, 0], [0, H + 4.2, 0], 0.09, {n: 8, r2: 0.025, grid: 2}); B.box('red', [-0.05, H + 4.2, -0.05], [0.05, H + 4.34, 0.05], {cut: 0.01});
  // Three wires to the ground, with sleeves that are seen.
  for (const [a, d] of [[60, 21], [180, 22], [300, 21]]) { const t = a * Math.PI / 180, x = Math.sin(t) * d, z = Math.cos(t) * d - (a === 180 ? 0 : 0); for (const y of [ys[7], ys[12]]) B.tube('steel', [Math.sin(t) * half(y), y, Math.cos(t) * half(y)], [x, 0.5, z], 0.018, {n: 4, caps: false, grid: 6}); B.box('concrete', [x - 0.5, 0, z - 0.5], [x + 0.5, 0.55, z + 0.5], {cut: 0.08}); B.tube('yellow', [x * 0.94, 1.5, z * 0.94], [x * 0.88, 3.1, z * 0.88], 0.05, {n: 7}); }
  B.nav = [[0, H + 4.4, 0, 2, 0], ...[ys[4], ys[7], ys[10], ys[13]].flatMap((y, i) => [[half(y) + 0.1, y, half(y) + 0.1, 0, 0.15 * i], [-half(y) - 0.1, y, -half(y) - 0.1, 0, 0.15 * i]])];
  // Lamps at the foot that look up into the lattice: the thing is seen from the other side of the field.
  for (const [x, z] of [[-4.9, 4.9], [4.9, 4.9], [-4.9, -4.9], [4.9, -4.9]]) {
    const l = Math.hypot(x, 9, z), n = [-x / l * 0.55, 0.93, -z / l * 0.55], q = Math.hypot(...n);
    B.box(DARK, [x - 0.22, 0.3, z - 0.22], [x + 0.22, 0.5, z + 0.22], {cut: 0.04}); B.box('cold', [x - 0.17, 0.5, z - 0.17], [x + 0.17, 0.53, z + 0.17], {cut: 0}); B.halo([x, 0.7, z], COLD, 2.0, {k: 0.5});
    B.shineAt([x, 0.62, z], COLD, 900, {dir: n.map((v) => v / q), angle: 24, r: 0.15});
  }

  // ----- the deck and what stands on it
  B.part('yard', {sun: 1, cast: true, near: 320, grid: 0.8});
  { const {min: a, max: b} = Q.deck; B.box('grate', [a[0], b[1] - 0.05, a[2]], b, {cut: 0, grid: 0.6, skip: 'y'}); B.box(DARK, [a[0], 0, a[2]], [b[0], b[1] - 0.05, b[2]], {cut: 0.02, grid: 1.2}); B.box('hazard', [a[0] - 0.01, 0.05, b[2] - 0.01], [b[0] + 0.01, 0.24, b[2] + 0.012], {cut: 0, grid: 1.2}); B.box('grate', Q.step.min, Q.step.max, {cut: 0.02}); B.box('yellow', [Q.step.min[0], 0.13, 6.44], [Q.step.max[0], 0.16, 6.5], {cut: 0}); }
  rail(B, [[-1.6, 5.95], [-5.95, 5.95], [-5.95, -5.95], [5.95, -5.95], [5.95, 5.95], [1.6, 5.95]], {y: 0.3, h: 1.1});
  { // The cabinet: doors, a lit panel for the tester, a hood; cables up the mast.
    const {min: a, max: b} = Q.relay_cabinet; B.box(['wall', {color: [.46, .47, .45]}], a, b, {cut: 0.03, grid: 0.4}); B.box(DARK, [a[0] - 0.08, b[1], a[2] - 0.05], [b[0] + 0.08, b[1] + 0.07, b[2] + 0.32], {cut: 0.02}); B.lamp('cold', [a[0] + 0.15, b[1] - 0.015, b[2] + 0.12], [b[0] - 0.15, b[1] - 0.001, b[2] + 0.22], {power: 90, cut: 0});
    const z = b[2]; B.box(DARK, [-0.56, 0.86, z], [0.56, 2.14, z + 0.02], {cut: 0.012}); B.box(['wall', {color: [.42, .17, .045]}], [-0.5, 0.92, z + 0.018], [0.5, 2.08, z + 0.03], {cut: 0.006}); B.label('ui:relay', [0, 1.82, z + 0.034], [0, 0, 1], 0.7, 0.34, {glow: 1.1, draw: wave}); B.label('ЩИТ\nРЕТРАНСЛЯТОРА', [0, 1.36, z + 0.034], [0, 0, 1], 0.76, 0.3, {fg: '#f4e7cb', bg: null, weight: 700}); B.box('steel', [0.38, 1.1, z + 0.03], [0.43, 1.26, z + 0.07], {cut: 0.01});
    for (let i = 0; i < 4; i++) B.box([['green', 'green', 'amber', 'cyan'][i], {glow: 4}], [-0.4 + i * 0.1, 1.02, z + 0.03], [-0.36 + i * 0.1, 1.06, z + 0.04], {cut: 0}); B.label('⚡ 380 В', [0, 0.62, z + 0.004], [0, 0, 1], 0.62, 0.2, {fg: '#181510', bg: '#e0a42c', weight: 800}); B.shineAt([0, 1.75, z + 0.5], CYAN, 1.3, {r: 0.2});
    for (const x of [-0.5, -0.38, -0.26]) B.pipe('rubber', [[x, b[1], a[2] + 0.3], [x, 3.3, a[2] + 0.3], [-2.0, 4.2, -2.0], [-1.55, 12, -1.55]], 0.03, {n: 6, bend: 0.3, grid: 2});
    B.box(DARK, [-4.6, 0.3, -5.3], [-2.6, 1.5, -4.2], {cut: 0.05, grid: 0.7}); B.box(ORANGE, [-4.5, 0.5, -4.21], [-2.7, 1.3, -4.18], {cut: 0.01}); B.label('БАТАРЕИ', [-3.6, 1.05, -4.175], [0, 0, 1], 1.3, 0.26, {fg: '#fff1d6', bg: null, weight: 800}); cable(B, [-2.6, 0.9, -4.7], [-0.8, 0.9, -1.4], {sag: 0.3, r: 0.03}); }
  // Panels in a row to the west, a crate of spares with a cloth over it, a lonely stool with a mug: somebody waits here at times.
  for (let i = 0; i < 4; i++) { const z = -9 + i * 5.4; B.tube(DARK, [-14, 0, z], [-14, 1.9, z], 0.09, {n: 8}); B.box('concrete', [-14.4, 0, z - 0.4], [-13.6, 0.25, z + 0.4], {cut: 0.05}); B.at([-14, 2.0, z], -138, () => { B.box('solar', [-2.2, -0.03, -1.3], [2.2, 0.03, 1.3], {cut: 0, grid: 2}); B.box('steel', [-2.25, -0.06, -1.35], [2.25, -0.03, 1.35], {cut: 0, grid: 3}); }, 66); } B.pipe('rubber', [[-13.8, 0.12, -9], [-13.6, 0.06, 7.2], [-6, 0.06, 5]], 0.04, {n: 6, bend: 0.4, grid: 3});
  B.box(['orange', {tint: 0.6}], [3.6, 0.3, 3.4], [5.0, 1.05, 4.4], {cut: 0.04, grid: 0.6}); B.box(DARK, [3.55, 0.92, 3.35], [5.05, 1.08, 4.45], {cut: 0.03}); bottle(B, [5.3, 0.3, 2.6], {r: 0.13, h: 1.2, mat: 'teal'}); bottle(B, [5.3, 0.3, 2.25], {r: 0.13, h: 1.2, mat: 'white'});
  facing(B, [0, 0, 9.6], 180, () => { for (const x of [-1.5, 1.5]) B.tube(DARK, [x + 4.6, 0, 0], [x + 4.6, 2.3, 0], 0.05, {n: 7}); B.box(DARK, [2.9, 1.35, 0.0], [6.3, 2.35, 0.06], {cut: 0.015}); B.label('РЕТРАНСЛЯТОР Р-7\nСВЯЗЬ РАЙОНА. НЕ ГЛУШИТЬ', [4.6, 1.85, 0.065], [0, 0, 1], 3.2, 0.9, {fg: '#ffd9a0', bg: null, glow: 1.0, weight: 700}); }); B.shineAt([-4.6, 2.9, 10.6], WARM, 4, {r: 0.2});
  // Lamps under the top rail light the deck; one on a post stands over the cabinet.
  for (const [x, z, dx, dz] of [[-5.9, -3, 1, 0], [-5.9, 3, 1, 0], [5.9, -3, -1, 0], [5.9, 3, -1, 0], [-3.4, -5.9, 0, 1], [3.4, -5.9, 0, 1], [-3.6, 5.9, 0, -1], [3.6, 5.9, 0, -1]]) { B.box(DARK, [x - (dz ? 0.32 : 0.04), 1.28, z - (dx ? 0.32 : 0.04)], [x + (dz ? 0.32 : 0.04), 1.37, z + (dx ? 0.32 : 0.04)], {cut: 0.01}); B.lamp('warm', [x - (dz ? 0.27 : 0.03) + dx * 0.03, 1.272, z - (dx ? 0.27 : 0.03) + dz * 0.03], [x + (dz ? 0.27 : 0.03) + dx * 0.03, 1.281, z + (dx ? 0.27 : 0.03) + dz * 0.03], {power: 120, cut: 0}); B.halo([x + dx * 0.06, 1.25, z + dz * 0.06], WARM, 0.55, {k: 0.3}); }
  B.tube(DARK, [2.9, 0.3, 1.2], [2.9, 3.5, 1.2], 0.05, {n: 8, grid: 1}); B.tube(DARK, [2.9, 3.45, 1.2], [1.5, 3.62, 1.2], 0.035, {n: 6}); B.box('white', [1.05, 3.54, 1.02], [1.75, 3.66, 1.38], {cut: 0.03}); B.lamp('warm', [1.1, 3.525, 1.07], [1.7, 3.541, 1.33], {power: 520, cut: 0}); B.halo([1.4, 3.45, 1.2], WARM, 1.5, {k: 0.45});
  bay(B, S.park_1, 1);
  standard(B, P, {at: () => ({name: 'yard'}), mast: {mat: 'cold', I: 700, tone: COLD}});
  scatter(B, [[-20, 14, 6, 11, 0.6], [22, -8, 6, 11, 0.7], [18, 26, 6, 9, 0.45], [-10, -20, 6, 10, 0.7]], {seed: 51}); rock(B, [-24, -0.3, -10], 2.6, 3.1); rock(B, [26, -0.3, 8], 2.2, 5.2); rock(B, [9, -0.2, -17], 1.7, 8.8);
  ground(B, -26, -22, 26, 38, [Q.deck], 1.3);
  B.ruts([[0, 42], [4, 30], [12, 22], [14, 16]], 1.9, 0.8); B.trodden(0, 9, 3, 3.4, 0.7); B.trodden(9, 11, 5, 2.4, 0.5);
  for (const [x, z] of [[0, 10], [0, 1.4], [-9, 6], [12, 12], [0, 22]]) B.probe('out', [x, 1.4, z], 1);
  B.light([0, 2.1, 0.4], CYAN, 6, 5); B.light([1.4, 3.3, 1.6], WARM, 24, 11); B.farHalos = true;
  void bulkhead; void clutter; void RED;
}

function wave(g, w, h) { g.fillStyle = '#04151b'; g.fillRect(0, 0, w, h); g.strokeStyle = '#43d6f0'; g.lineWidth = h * 0.03; g.beginPath(); for (let i = 0; i <= 60; i++) g.lineTo(w * i / 60, h * (0.55 + 0.26 * Math.sin(i * 0.55) * Math.exp(-(((i - 30) / 15) ** 2)))); g.stroke(); g.fillStyle = '#ffb45c'; g.font = `700 ${h * 0.17}px "Segoe UI"`; g.fillText('НЕСУЩАЯ', w * 0.05, h * 0.2); g.fillStyle = '#5fe08a'; g.fillRect(w * 0.8, h * 0.1, w * 0.12, h * 0.1); }
