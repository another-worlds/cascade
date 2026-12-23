// «Колесо»: a hangar without a front wall: from the road you look into a lit
// box with an orange wall, and over its roof a wheel four metres high turns.
// The fence is made of old wheels dug half into the ground.
import {standard, dock, bay, ground, strip, pendant, bigSign, facing, cable, clutter, rack, mug, plant, bottle, coat, locker, washer, WARM, COLD, AMBER} from './common.mjs';
import {rock, scatter, toolWall, lampString} from './field.mjs';
import {wheel} from './garrison.mjs';

const ORANGE = ['paint', {}];
export function garage(B, P) {
  const S = Object.fromEntries(P.spots.map((s) => [s.id, s])), Q = Object.fromEntries(P.solids.map((s) => [s.id, s]));
  const SHELL = ['ribs', {color: [.36, .35, .32]}], INNER = ['wall', {color: [.55, .20, .05]}], PALE = ['pale', {color: [.50, .47, .41]}], DARK = 'graphite';
  B.rugs = [[-15, -9, 15, 9, 'concrete']];
  B.haze = [0.12, 0.10, 0.07, 0.005]; B.low = [0.085, 0.08, 0.072]; B.sky = [0.028, 0.03, 0.036];

  // ----- the box: three walls, a roof on columns
  B.part('far', {sun: 1, cast: true, far: true, grid: 1.1});
  for (const id of ['back', 'left', 'right']) {
    const {min: a, max: b} = Q[id]; B.box(SHELL, a, b, {cut: 0.04, grid: 1.2});
    const back = id === 'back', k = id === 'left' ? 1 : -1, x = id === 'left' ? b[0] : a[0];
    // The lining: an orange field, a pale one over it, a dark foot; posts every 5 m.
    const lay = (m, y0, y1, d) => (back ? B.box(m, [a[0] + 0.6, y0, b[2] - 0.01], [b[0] - 0.6, y1, b[2] + d], {cut: 0, grid: 0.36, max: 90, skip: 'zxXyY'}) : B.box(m, [Math.min(x - k * 0.01, x + k * d), y0, a[2] + 0.02], [Math.max(x - k * 0.01, x + k * d), y1, b[2] - 0.05], {cut: 0, grid: 0.36, max: 90, skip: k > 0 ? 'xyY' : 'XyY'}));
    lay(DARK, 0.02, 0.34, 0.05); lay(INNER, 0.34, 2.5, 0.03); lay(['white', {}], 2.5, 2.62, 0.034); lay(PALE, 2.62, 6.35, 0.03);
    if (back) for (let q = -14; q <= 14.1; q += 4.667) B.box(DARK, [q - 0.1, 0, b[2]], [q + 0.1, 6.4, b[2] + 0.16], {cut: 0.02, grid: 1.2}); else for (let z = a[2] + 2; z < b[2]; z += 4) B.box(DARK, [Math.min(x, x + k * 0.16), 0, z - 0.1], [Math.max(x, x + k * 0.16), 6.4, z + 0.1], {cut: 0.02, grid: 1.2});
  }
  { const {min: a, max: b} = Q.roof; B.box(SHELL, [a[0], a[1] + 0.12, a[2]], b, {cut: 0.08, grid: 1.6}); B.box(['pale', {color: [.42, .41, .38]}], [a[0] + 0.2, a[1], a[2] + 0.2], [b[0] - 0.2, a[1] + 0.13, b[2] - 0.2], {cut: 0, grid: 1.0});
    B.box(['orange', {}], [a[0] - 0.02, a[1] + 0.08, b[2]], [b[0] + 0.02, b[1] + 0.1, b[2] + 0.06], {cut: 0.02, grid: 1.6}); B.lamp('warm', [a[0] + 0.2, a[1] + 0.02, b[2] - 0.14], [b[0] - 0.2, a[1] + 0.05, b[2] - 0.02], {power: 60, cut: 0});
    for (let x = -13; x < 14; x += 5.2) B.box(DARK, [x - 0.1, a[1] - 0.3, a[2] + 0.7], [x + 0.1, a[1], b[2] - 0.3], {cut: 0.02, grid: 2}); }
  for (const id of Object.keys(Q).filter((k) => k.startsWith('column'))) { const {min: a, max: b} = Q[id]; B.box(DARK, a, b, {cut: 0.04, grid: 1.2}); B.box('hazard', [a[0] - 0.02, 0.25, a[2] - 0.02], [b[0] + 0.02, 1.5, b[2] + 0.02], {cut: 0.02}); B.box('concrete', [a[0] - 0.2, 0, a[2] - 0.2], [b[0] + 0.2, 0.25, b[2] + 0.2], {cut: 0.04}); }
  { const s = P.decor.find((d) => d.kind === 'sign'); facing(B, [s.pos[0] - 1.6, s.pos[1] + 0.05, s.pos[2] + 0.18], 180, () => bigSign(B, 'ГАРАЖ «КОЛЕСО»', 10.5, 0.95, {glow: 2.0, accent: 'amber'})); }
  // On the roof: machines and the foot of the wheel.
  for (const x of [-11, -7.4]) { B.box('white', [x - 1.2, 7.3, -6.8], [x + 1.2, 8.4, -5.0], {cut: 0.06, grid: 1}); B.lathe(DARK, [x, 8.4, -5.9], [[0.6, 0], [0.6, 0.1], [0.54, 0.1], [0.52, 0.02], [0.001, 0.02]], {n: 20}); }
  for (let i = 0; i < 4; i++) B.at([-2 + i * 3.4, 8.0, -5.8], 180, () => { B.box('solar', [-1.6, -0.03, -1.1], [1.6, 0.03, 1.1], {cut: 0, grid: 2}); B.tube(DARK, [0, -0.9, 0], [0, 0, 0], 0.05, {n: 6}); }, 40);
  const W = [10.8, 10.3, 7.6];
  for (const k of [-1, 1]) B.tube(DARK, [W[0] + k * 1.6, 7.3, W[2] - 0.62], [W[0], W[1], W[2] - 0.62], 0.1, {n: 8, grid: 1}); B.tube(DARK, [W[0], W[1], W[2] - 0.8], [W[0], W[1], W[2] + 0.1], 0.16, {n: 12}); B.box(DARK, [W[0] - 2, 7.3, W[2] - 0.8], [W[0] + 2, 7.48, W[2] - 0.44], {cut: 0.03});
  // The wheel itself turns: a real tyre with cleats, a pale rim, a ring of light.
  B.part('wheel', {sun: 1, cast: true, far: true, grid: 0.6, spin: {c: W, axis: 'z', v: 0.35}});
  B.at(W, 0, () => {
    const R = 2.15, w = 0.8;
    B.sheet('rubber', 48, 10, (u, v) => { const a = u * Math.PI * 2, f = v * Math.PI, r = R * (0.72 + 0.28 * Math.sin(f) ** 0.5), z = -w / 2 * Math.cos(f); return [Math.sin(a) * r, Math.cos(a) * r, z]; }, {two: true});
    for (let i = 0; i < 28; i++) { const a = i / 28 * Math.PI * 2; for (const s of [-1, 1]) B.at([Math.sin(a + s * 0.05) * R, Math.cos(a + s * 0.05) * R, s * 0.18], 0, () => B.box('rubber', [-0.1, -0.05, -0.17], [0.1, 0.09, 0.17], {cut: 0.02}), 0, -a * 180 / Math.PI); }
    B.sheet(['pale', {rough: 0.4}], 48, 4, (u, v) => { const a = u * Math.PI * 2, r = R * (0.72 - 0.5 * v); return [Math.sin(a) * r, Math.cos(a) * r, 0.3 - 0.24 * Math.sin(v * Math.PI)]; }); B.sheet(['pale', {rough: 0.4}], 48, 4, (u, v) => { const a = -u * Math.PI * 2, r = R * (0.72 - 0.5 * v); return [Math.sin(a) * r, Math.cos(a) * r, -0.3 + 0.24 * Math.sin(v * Math.PI)]; });
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; B.at([Math.sin(a) * R * 0.44, Math.cos(a) * R * 0.44, 0.1], 0, () => B.box(['orange', {}], [-0.12, -R * 0.23, -0.05], [0.12, R * 0.23, 0.2], {cut: 0.04}), 0, -a * 180 / Math.PI); B.tube('steel', [Math.sin(a + 0.5) * R * 0.17, Math.cos(a + 0.5) * R * 0.17, 0.2], [Math.sin(a + 0.5) * R * 0.17, Math.cos(a + 0.5) * R * 0.17, 0.42], 0.05, {n: 6}); }
    B.tube(['orange', {}], [0, 0, 0.0], [0, 0, 0.34], R * 0.24, {n: 24}); B.tube('white', [0, 0, 0.34], [0, 0, 0.42], R * 0.1, {n: 18});
    B.sheet(['amber', {glow: 6}], 64, 5, (u, v) => { const a = u * Math.PI * 2, b = v * Math.PI * 2, r = R * 0.755 + 0.045 * Math.cos(b); return [Math.sin(a) * r, Math.cos(a) * r, 0.40 + 0.045 * Math.sin(b)]; }, {two: true});
  });
  B.part('far'); for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; B.shineAt([W[0] + Math.sin(a) * 1.65, W[1] + Math.cos(a) * 1.65, W[2] + 0.75], AMBER, 7, {r: 0.05}); } B.halo([W[0], W[1], W[2] + 0.6], AMBER, 7.5, {k: 0.34});

  // ----- the floor, the light under the roof
  B.part('yard', {sun: 1, cast: true, near: 420, grid: 0.8});
  B.box(['plate', {color: [.27, .265, .25], pattern: 'paint', rough: 0.36}], [-14.4, -0.05, -9], [14.4, 0.028, 9], {cut: 0, grid: 0.6, skip: 'y'}); B.box(['concrete', {tint: 0.95}], [-15, -0.05, 9], [15, 0.026, 13.5], {cut: 0.02, grid: 1.2, skip: 'y'});
  for (const x of [-11.6, -6.6, -1.8, 3.2, 7.8]) B.box('yellow', [x - 0.06, 0.028, -6.4], [x + 0.06, 0.033, 6.6], {cut: 0, grid: 1.2}); B.box('hazard', [-14.4, 0.028, 8.4], [14.4, 0.034, 8.8], {cut: 0, grid: 1.2});
  [['1', -9.1], ['2', 0.6], ['3', 5.5]].forEach(([n, x]) => B.label(n, [x, 0.032, 5.2], {yaw: 0, pitch: -90}, 1.6, 1.6, {fg: '#e2a63a', bg: null, weight: 900, size: 0.95, rough: 0.7}));
  for (const x of [-10.4, -5.2, 0, 5.2, 10.4]) for (const z of [-6.2, -1.6, 3.2]) { B.box(DARK, [x - 1.35, 6.04, z - 0.14], [x + 1.35, 6.12, z + 0.14], {cut: 0.02, grid: 9}); B.lamp('cold', [x - 1.3, 6.02, z - 0.1], [x + 1.3, 6.042, z + 0.1], {power: 92, cut: 0}); for (const k of [-1, 1]) B.tube('steel', [x + k, 6.12, z], [x + k, 6.4, z], 0.008, {n: 4}); }
  B.box('yellow', [-14.2, 5.5, -3.1], [14.2, 5.86, -2.86], {cut: 0.03, grid: 1.4}); B.box(DARK, [-5.6, 5.2, -3.3], [-4.6, 5.9, -2.66], {cut: 0.04}); B.tube('steel', [-5.1, 5.2, -2.98], [-5.1, 3.7, -2.98], 0.012, {n: 5}); B.box(['orange', {}], [-5.24, 3.45, -3.08], [-4.96, 3.72, -2.88], {cut: 0.03}); B.sweep('steel', [[-5.1, 3.45, -2.98], [-5.1, 3.3, -2.98], [-5.0, 3.18, -2.98], [-4.92, 3.28, -2.98]], 0.024, {n: 7, bend: 0.1});
  B.label('5 Т', [2.4, 5.68, -2.855], [0, 0, 1], 0.9, 0.3, {fg: '#1c1a16', bg: null, weight: 900});
  // Reels of hose from the ceiling, fans in the back wall that turn.
  for (const [x, m] of [[-7.2, ['orange', {}]], [2.8, ['teal', {tint: 2}]], [8.4, ['orange', {}]]]) { B.tube(m, [x - 0.12, 5.3, -5.4], [x + 0.12, 5.3, -5.4], 0.34, {n: 22}); B.tube('rubber', [x - 0.09, 5.3, -5.4], [x + 0.09, 5.3, -5.4], 0.38, {n: 22}); B.box(DARK, [x - 0.18, 5.5, -5.5], [x + 0.18, 6.1, -5.3], {cut: 0.01}); B.sweep('rubber', [[x + 0.02, 5.0, -5.06], [x + 0.02, 3.2, -5.0], [x + 0.08, 2.3, -4.95]], 0.02, {n: 6, bend: 0.6}); B.tube('steel', [x + 0.08, 2.32, -4.95], [x + 0.1, 2.1, -4.94], 0.028, {n: 8}); }
  // The letters hang on two rails in front of the wall's posts, the drawing between two of them.
  for (const y of [4.02, 4.58]) B.box(DARK, [-5.9, y - 0.03, -8.842], [1.24, y + 0.03, -8.8], {cut: 0.006, grid: 1.2});
  B.label('КОЛЕСО', [-2.33, 4.3, -8.79], [0, 0, 1], 7.6, 1.5, {fg: '#d9671d', bg: null, weight: 900, size: 0.95, near: false}); B.label('схема', [-11.66, 4.3, -8.955], [0, 0, 1], 3.2, 2.0, {draw: drawing, rough: 0.8});

  // ----- the corner of tools and the desk
  facing(B, [12.2, 0, -9], 180, () => { B.box(PALE, [-1.8, 2.15, 0], [1.8, 2.2, 0.5], {cut: 0.01}); B.lamp('warm', [-1.7, 2.13, 0.36], [1.7, 2.145, 0.44], {power: 80, cut: 0}); });
  facing(B, [6.7, 0, -8.94], 180, () => toolWall(B, 3.4, 1.0, 1.7, {seed: 23, mat: DARK})); B.shineAt([6.7, 2.9, -7.9], WARM, 9, {r: 0.2});
  { const [x, y, z] = S.garage_bench.pos; B.box(['orange', {tint: 0.8}], [x - 1.2, y, z - 0.42], [x - 0.7, y + 0.34, z - 0.1], {cut: 0.02}); for (let i = 0; i < 3; i++) B.box('dark', [x - 1.18, y + 0.04 + i * 0.1, z - 0.1], [x - 0.72, y + 0.11 + i * 0.1, z - 0.09], {cut: 0}); B.box('teal', [x + 0.2, y, z - 0.42], [x + 0.55, y + 0.12, z - 0.12], {cut: 0.02}); B.tube('steel', [x + 0.1, y + 0.08, z - 0.27], [x + 0.75, y + 0.08, z - 0.27], 0.016, {n: 7}); mug(B, [x + 0.95, y, z - 0.3], 'white', 50); }
  facing(B, [14.4, 0, -6.6], 90, () => { for (const [x, n, m] of [[-0.62, 1, ['teal', {tint: 1.5}]], [0, 2, ['orange', {tint: 0.8}]], [0.62, 3, ['teal', {tint: 1.5}]]]) B.at([x, 0.03, 0], 0, () => locker(B, {n, mat: m})); });
  facing(B, [14.385, 0, -3.4], 90, () => { B.box(['wood', {tint: 1.1}], [-0.9, 1.62, 0], [0.9, 1.72, 0.03], {cut: 0.006}); [['cloth', {color: [.44, .18, .05]}], ['cloth', {color: [.12, .16, .19]}]].forEach((m, i) => coat(B, -0.45 + i * 0.8, 1.66, m, i + 3)); }); B.label('АРЕНДА', [14.35, 2.75, -1.2], [-1, 0, 0], 2.4, 0.5, {fg: '#ffd9a0', bg: null, glow: 2.0, weight: 800}); B.shineAt([13.6, 2.7, -1.2], WARM, 6, {r: 0.2});
  plant(B, [14.0, 0.03, 1.4], {h: 1.1, n: 22, r: 0.2, seed: 9, pot: ['orange', {}]}); lampString(B, [14.3, 3.4, 1.8], [11.2, 5.9, -8.8], {n: 12, sag: 0.8, I: 0.5});
  B.label('плакат', [14.35, 1.8, -5.0 + 0.2], [-1, 0, 0], 0.9, 1.2, {draw: poster, rough: 0.6});
  // The left wall: a rack of tyres; the stack that the data puts in the corner.
  { const {min: a, max: b} = Q.wheels; for (const [x, z, n] of [[a[0] + 0.62, a[2] + 0.62, 5], [b[0] - 0.55, a[2] + 0.6, 4], [a[0] + 0.62, b[2] - 0.55, 3]]) for (let i = 0; i < n; i++) wheel(B, [x, 0.2 + i * 0.36, z], 0.56, 0.34); }
  facing(B, [-14.4, 0, -1.2], -90, () => { for (const y of [2.5, 3.9]) { for (const x of [-4, -1.4, 1.4, 4]) B.box(DARK, [x - 0.04, y - 0.1, 0], [x + 0.04, y, 0.75], {cut: 0}); for (const z of [0.18, 0.62]) B.tube('steel', [-4.4, y + 0.02, z], [4.4, y + 0.02, z], 0.03, {n: 6, grid: 2}); for (let i = 0; i < 10; i++) { if ((i * 7 + y * 10) % 11 < 2) continue; B.at([-4.0 + i * 0.86, y + 0.55, 0.4], 0, () => wheel(B, [0, 0, 0], 0.54, 0.32, (i % 2 ? 4 : -5) + 90 - 90 + 90)); } } });
  for (let i = 0; i < 4; i++) bottle(B, [-14.0, 0.03, 4.0 + i * 0.36], {r: 0.14, h: 1.35, mat: ['teal', 'white', 'orange', 'teal'][i]});

  // ----- outside: the fence of wheels, posts, stones
  for (let i = 0; i < 9; i++) for (const k of [-1, 1]) { const z = 12.4 + i * 1.75, x = k * (16.2 - i * 0.62); if (k > 0 && z > 25 && z < 28.5 && x < 10) continue; B.at([x, 0.02, z], 0, () => wheel(B, [0, 0, 0], 0.72, 0.42, k * 14 + (i * 13 % 9))); if (i % 2 === 0) { B.tube('white', [x, 0.6, z], [x, 1.35, z], 0.035, {n: 7}); B.box('amber', [x - 0.05, 1.35, z - 0.05], [x + 0.05, 1.43, z + 0.05], {cut: 0.01}); B.halo([x, 1.45, z], AMBER, 0.9, {k: 0.45}); B.shineAt([x, 1.6, z], AMBER, 1.3, {r: 0.04}); } }
  for (const x of [-9.8, 0, 9.8]) washer(B, [x, 6.42, 9.06], [0, 0, 1], {power: 260, mat: 'warm', tone: WARM, L: 1.6, out: 0.7});
  scatter(B, [[-22, 6, 4, 9, 0.5], [21, 14, 4, 8, 0.45], [-19, 24, 5, 8, 0.4], [20, -8, 4, 8, 0.6]], {seed: 44}); rock(B, [-24, -0.2, -6], 1.9, 3); rock(B, [24, -0.2, 2], 1.6, 6);
  standard(B, P, {at: () => ({name: 'yard'}), mast: {mat: 'warm', I: 1200, tone: WARM, pole: DARK}, terminals: {'*': {mat: ['orange', {tint: 0.75}], name: 'АРЕНДА И ЗАРЯДКА'}}});
  for (const d of P.decor.filter((q) => q.kind === 'cable')) cable(B, d.from, d.to, {sag: 0.45, r: 0.026, mat: ['orange', {tint: 0.8}]});
  ground(B, -30, 13.4, 30, 33.4, [], 1.2); ground2(B);
  B.ruts([[0, 34], [0, 20], [-5, 12], [-9.8, 8]], 2.4, 0.9); B.ruts([[1, 34], [1, 20], [0.4, 10]], 2.4, 0.7); B.ruts([[2, 34], [4, 20], [6, 10]], 2.4, 0.8); B.trodden(12, 12, 4, 3, 0.6); B.trodden(0, 18, 8, 5, 0.45);
  B.fills.push({min: [-14.5, 0, -9.05], max: [14.5, 6.45, 7], c: [0.13, 0.125, 0.115]});
  for (const [x, z] of [[-9.8, -1.6], [0, -1.6], [6, -1.6], [12.6, -4], [12.9, 0.4], [-5.6, -4.4], [-10, 5], [5, 5]]) B.probe('in', [x, 1.2, z], z > 0 ? 1 : 0); for (const [x, z] of [[0, 14], [-8, 20], [8, 20], [0, 28]]) B.probe('out', [x, 1.2, z], 1);
  B.light([-5, 5.6, 0], COLD, 60, 16); B.light([5, 5.6, 0], COLD, 60, 16); B.light([12.8, 2.6, -4.4], WARM, 14, 8); B.light([W[0], W[1], W[2] + 2], AMBER, 20, 14);
  B.walks = [{a: [-12, 10.4], b: [8, 10.4], n: 1, v: 1.0, figure: 'docker', suit: true}];
  B.farHalos = true;
  void dock; void bay; void strip; void pendant; void rack; void clutter; void ORANGE;
}
function ground2() { /* the sides of the hangar lie on the settlement's own plates */ }

function drawing(g, w, h) {
  g.fillStyle = '#17323c'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(160,215,230,.16)'; g.lineWidth = Math.max(1.5, h * 0.006); for (let i = 1; i < 10; i++) { g.beginPath(); g.moveTo(w * i / 10, 0); g.lineTo(w * i / 10, h); if (i < 7) { g.moveTo(0, h * i / 6.25); g.lineTo(w, h * i / 6.25); } g.stroke(); }
  g.strokeStyle = '#d6eef4'; g.lineWidth = h * 0.012; for (const x of [0.24, 0.5, 0.76]) { g.beginPath(); g.arc(w * x, h * 0.66, h * 0.14, 0, 7); g.stroke(); g.beginPath(); g.arc(w * x, h * 0.66, h * 0.06, 0, 7); g.stroke(); } g.strokeRect(w * 0.12, h * 0.36, w * 0.76, h * 0.18); g.strokeRect(w * 0.66, h * 0.18, w * 0.2, h * 0.18); g.fillStyle = '#ffb45c'; g.font = `700 ${h * 0.08}px "Segoe UI"`; g.fillText('ДАВЛЕНИЕ: 0 (И НЕ НАДО)', w * 0.06, h * 0.13);
}
function poster(g, w, h) { g.fillStyle = '#efe3c8'; g.fillRect(0, 0, w, h); g.fillStyle = '#d9671d'; g.beginPath(); g.arc(w / 2, h * 0.4, w * 0.36, 0, 7); g.fill(); g.fillStyle = '#efe3c8'; g.beginPath(); g.arc(w / 2, h * 0.4, w * 0.17, 0, 7); g.fill(); g.fillStyle = '#20231f'; g.textAlign = 'center'; g.font = `900 ${h * 0.09}px "Segoe UI"`; g.fillText('ЕДЕШЬ —', w / 2, h * 0.82); g.fillText('ЗНАЧИТ, ЖИВ', w / 2, h * 0.92, w * 0.9); }
