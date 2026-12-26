// The parts of the big bench as they are held and seated: every `shape` of
// data/mvp-forge.json drawn by numbers. A part is drawn in the axes of the
// thing it belongs to (a weapon: -z the muzzle, y up, zero at the grip; a
// module: y up from its bottom) and moved so that its own zero is the middle
// of its seat (`c`): put at the seat, it is where it belongs.
import * as THREE from 'three';
import {Kit, P, metalOf, box, lathe, cyl, ring, tube, pull, circle, print, cell, once, solid, FONT} from './kit.mjs';
import {longShapes} from './long.mjs';

const PI = Math.PI, D = PI / 180;
/** An outline of (forward, up) pulled across: forward is −z. */
const side = (K, pts, w, paint, b = 0.002, x = 0) => K.add(pull(pts, w, b), paint, {r: [0, PI / 2, 0], p: [x, 0, 0]});
const both = (fn) => { fn(-1); fn(1); };
const AX = [0, 0.03];

/** Copper wound between two radii: ridges along z from z0 to z1 (z1 > z0). */
function winding(K, z0, z1, r, at = AX, paint = P.copper, r0 = 0.012) {
  const n = Math.max(3, Math.round((z1 - z0) / 0.0055)), s = (z1 - z0) / n, prof = [[r0, 0]];
  for (let i = 0; i < n; i++) prof.push([r - 0.0018, i * s], [r, i * s + s * 0.28], [r, i * s + s * 0.72], [r - 0.0018, (i + 1) * s]);
  prof.push([r0, z1 - z0]);
  K.z(prof, paint, z0, at, 30);
}
const disc = (K, z0, z1, r, paint, at = AX, b = 0.0016) => K.z([[0, 0], [r - b, 0], [r, b], [r, z1 - z0 - b], [r - b, z1 - z0], [0, z1 - z0]], paint, z0, at, 32);
/** A crystal: a six-sided prism with cut ends, light in it. */
function crystal(K, z0, z1, r, at) {
  const L = z1 - z0;
  K.add(lathe([[0, 0], [r * 0.55, 0], [r, r * 0.7], [r, L - r * 0.7], [r * 0.55, L], [0, L]], 6), P.violet, {r: [PI / 2, 0, 0], p: [at[0], at[1], z0]});
}
const screwX = (K, x, y, z, r = 0.0036, s = Math.sign(x) || 1) => K.add(cyl(r, 0.0022, 0.0008, 12), P.steel, {r: [0, 0, s > 0 ? -PI / 2 : PI / 2], p: [x, y, z]});
/** The hole of a muzzle: a dark disc looking forward. */
const bore = (K, z, r, at = AX) => K.add(new THREE.CircleGeometry(r, 20), P.bore, {r: [0, PI, 0], p: [at[0], at[1], z]});

const SHAPES = {
  body(K, o) {
    const m = metalOf(o.own), light = o.id === 'body_light', heavy = o.id === 'body_heavy', all = !o.piece;
    if (heavy && (all || o.piece === 'legs')) legs(K, 0.0165, -0.0265, -0.231, 0.231, 0.0062);
    if (heavy && o.piece === 'back') legs(K, 0.0285, -0.0265, -0.231, 0.231, 0.0062, true);
    if (!light && (all || o.piece === 'stock')) {
      // Two rails to the butt, the cheek's rest, the pad.
      for (const y of [0.05, 0.01]) K.z([[0, 0], [0.0065, 0], [0.0065, 0.13], [0, 0.13]], P.steel, 0.112, [0, y], 14);
      side(K, [[-0.128, 0.065], [-0.122, 0.057], [-0.128, 0.039], [-0.2, 0.039], [-0.206, 0.057], [-0.2, 0.065]], heavy ? 0.034 : 0.028, P.rubber, 0.004);
      side(K, [[-0.228, 0.07], [-0.246, 0.064], [-0.25, -0.052], [-0.242, -0.064], [-0.228, -0.06]], heavy ? 0.044 : 0.034, P.graph, 0.003);
      side(K, [[-0.247, 0.066], [-0.256, 0.058], [-0.26, -0.048], [-0.25, -0.062], [-0.246, -0.06]], heavy ? 0.047 : 0.036, heavy ? P.orange : P.rubber, 0.003);
      if (o.piece && heavy) tenon(K, 0.112);
    }
    if (!heavy && (all || o.piece === 'leaf')) leaf(K);
    if (o.piece && o.piece !== 'bare') return;
    if (heavy) stockLatch(K); else knuckle(K);
    counterSeat(K);
    side(K, [[-0.108, 0.064], [-0.118, 0.052], [-0.118, 0], [-0.1, -0.014], [-0.06, -0.022], [0.076, -0.022], [0.086, -0.04], [0.176, -0.04], [0.186, -0.022], [0.285, -0.018], [0.298, -0.004], [0.298, 0.058], [0.292, 0.066], [-0.1, 0.066]], 0.05, m, 0.003);
    both((s) => {
      side(K, [[0.008, 0.055], [-0.012, 0.04], [-0.012, 0.006], [0.006, -0.01], [0.168, -0.01], [0.196, 0.014], [0.196, 0.046], [0.187, 0.055]], 0.006, P.white, 0.0018, s * 0.0262);
      side(K, [[0.212, 0.05], [0.206, 0.044], [0.206, 0.012], [0.28, 0.012], [0.286, 0.018], [0.286, 0.05]], 0.004, P.dark, 0.0012, s * 0.0258);
      K.box([Math.min(s * 0.0272, s * 0.0282), 0.028, -0.276], [Math.max(s * 0.0272, s * 0.0282), 0.034, -0.216], P.cyan, 0.0004);
      side(K, [[-0.05, 0.05], [-0.1, 0.046], [-0.106, 0.036], [-0.106, 0.014], [-0.05, 0.014]], 0.004, P.orange, 0.0012, s * 0.0256);
      for (const [f, y] of [[0.004, 0.044], [0.004, 0.002], [0.18, 0.046], [0.156, 0]]) screwX(K, s * 0.0292, y, -f);
      side(K, [[-0.028, -0.03], [-0.068, -0.03], [-0.095, -0.104], [-0.09, -0.112], [-0.058, -0.114], [-0.05, -0.108]], 0.004, P.rubber, 0.0014, s * 0.0168);
    });
    // The rail the sight sits on.
    K.box([-0.0105, 0.064, -0.286], [0.0105, 0.0735, 0.088], P.graph, 0.0015);
    for (let i = 0; i < 16; i++) K.box([-0.0118, 0.0725, -0.278 + i * 0.0228], [0.0118, 0.0775, -0.266 + i * 0.0228], P.dark, 0.0008);
    // The collar the coil docks to.
    disc(K, -0.3, -0.284, 0.0365, m); disc(K, -0.303, -0.299, 0.02, P.brass);
    // Grip, guard, trigger.
    side(K, [[-0.016, -0.018], [-0.07, -0.018], [-0.106, -0.118], [-0.1, -0.13], [-0.056, -0.134], [-0.046, -0.126], [-0.022, -0.05]], 0.031, P.graph, 0.004);
    K.add(tube([[0, -0.021, -0.068], [0, -0.048, -0.068], [0, -0.059, -0.054], [0, -0.058, -0.004], [0, -0.044, 0.024]], 0.0034, 22, 8), P.steel);
    side(K, [[0.024, -0.018], [0.014, -0.018], [0.012, -0.034], [0.018, -0.047], [0.023, -0.046], [0.019, -0.034]], 0.008, P.orange, 0.001);
    if (light) {
      // No butt: a soft cap behind, a second grip in front of the cell.
      side(K, [[-0.106, 0.058], [-0.124, 0.05], [-0.128, 0.008], [-0.106, -0.004]], 0.044, P.rubber, 0.004);
      side(K, [[0.242, -0.014], [0.196, -0.014], [0.2, -0.1], [0.207, -0.112], [0.23, -0.112], [0.238, -0.1]], 0.029, P.graph, 0.004);
      both((s) => side(K, [[0.232, -0.032], [0.206, -0.032], [0.209, -0.094], [0.228, -0.094]], 0.004, P.rubber, 0.0012, s * 0.0148));
      K.box([-0.0115, -0.115, -0.231], [0.0115, -0.109, -0.206], P.orange, 0.002);
    }
    if (heavy) {
      // The hinge of the two legs under the coil, plates on the sides.
      K.box([-0.024, -0.036, -0.248], [0.024, -0.012, -0.214], P.graph, 0.004);
      both((s) => {
        side(K, [[0.012, 0.05], [0.004, 0.04], [0.004, 0.024], [0.176, 0.024], [0.184, 0.032], [0.184, 0.05]], 0.0055, P.slate, 0.0016, s * 0.0312);
        for (const f of [0.02, 0.168]) screwX(K, s * 0.0342, 0.037, -f);
      });
      K.box([-0.02, 0.066, 0.13], [0.02, 0.078, 0.2], P.rubber, 0.004);
    }
    K.box([-0.035, -0.021, -0.216], [-0.025, -0.003, -0.186], P.steel, 0.0015);
    K.mark(print('СЕВЕР', {w: 320, h: 72, bg: '#e6eaed', fg: '#20262b', weight: 800}), 0.086, 0.0194, [-0.0294, 0.031, -0.082], '-x', P.white);
    K.mark(print('СЕВЕР', {w: 320, h: 72, bg: '#e6eaed', fg: '#20262b', weight: 800}), 0.086, 0.0194, [0.0294, 0.031, -0.082], 'x', P.white);
    if (o.own) K.mark(print('СВОЙ СЛИТОК', {w: 320, h: 48, bg: '#cfd2d2', fg: '#3a3d3f'}), 0.066, 0.0099, [-0.0252, -0.0125, -0.24], '-x', P.titan);
  },
  coil(K) {
    disc(K, -0.316, -0.3, 0.034, P.gun); disc(K, -0.47, -0.456, 0.034, P.gun); disc(K, -0.391, -0.381, 0.0335, P.white);
    winding(K, -0.38, -0.317, 0.0295); winding(K, -0.455, -0.392, 0.0295);
    rods(K); guard(K);
  },
  coil_fast(K) {
    disc(K, -0.314, -0.3, 0.034, P.gun); disc(K, -0.47, -0.458, 0.034, P.gun);
    for (let i = 0; i < 5; i++) { const z = -0.456 + i * 0.0286; winding(K, z, z + 0.0225, 0.0285); if (i < 4) disc(K, z + 0.0235, z + 0.0275, 0.0345, P.steel); }
    // Fins on top: a fast coil runs hot.
    K.box([-0.013, 0.06, -0.452], [0.013, 0.065, -0.32], P.graph, 0.001);
    for (let i = 0; i < 14; i++) K.box([-0.015, 0.063, -0.45 + i * 0.0097], [0.015, 0.079, -0.4472 + i * 0.0097], P.steel, 0.0006);
    rods(K); guard(K, P.orange);
  },
  coil_strong(K) {
    disc(K, -0.316, -0.3, 0.034, P.gun); disc(K, -0.47, -0.456, 0.034, P.gun);
    winding(K, -0.352, -0.317, 0.0295); winding(K, -0.455, -0.42, 0.0295);
    disc(K, -0.362, -0.353, 0.0335, P.white); disc(K, -0.419, -0.41, 0.0335, P.white);
    crystal(K, -0.411, -0.361, 0.0175, AX);
    for (let i = 0; i < 3; i++) { const a = PI / 2 + i * PI * 2 / 3, c = Math.cos(a) * 0.0235, s = Math.sin(a) * 0.0235; K.add(tube([[c, 0.03 + s, -0.36], [c * 0.86, 0.03 + s * 0.86, -0.386], [c, 0.03 + s, -0.412]], 0.0022, 10, 6), P.brass); }
    rods(K); guard(K, P.slate);
  },
  barrel(K, o) {
    const L = o.len, m = metalOf(o.own), end = -0.5 - L;
    // The thread that goes into the coil, the sleeve nut.
    K.z([[0, 0], [0.0125, 0], [0.0125, 0.032], [0.011, 0.034], [0, 0.034]], P.brass, -0.504, AX, 20);
    K.add(pull(circle(0, 0, 0.0245, 12).flatMap(([x, y]) => [[x, y]]), 0.03, 0.002), P.graph, {p: [0, 0.03, -0.516]});
    if (L > 0.35) {
      const n = 72, out = Array.from({length: n}, (_, i) => { const a = i / n * PI * 2, k = Math.max(0, Math.cos(a * 6)); return [Math.cos(a) * (0.0165 - 0.0042 * k * k), Math.sin(a) * (0.0165 - 0.0042 * k * k)]; });
      disc(K, -0.552, -0.53, 0.0175, m);
      K.add(pull(out, L - 0.105, 0.0014), m, {p: [0, 0.03, -0.552 - (L - 0.105) / 2]});
      disc(K, end + 0.018, end + 0.056, 0.0175, m); disc(K, end + 0.04, end + 0.047, 0.0192, P.orange);
    } else if (L > 0.2) {
      disc(K, end + 0.02, -0.53, 0.0135, m);
      for (let i = 0; i < 5; i++) disc(K, -0.553 - i * 0.026, -0.534 - i * 0.026, 0.0205, m, AX, 0.002);
      disc(K, end + 0.028, end + 0.035, 0.0165, P.orange);
    } else {
      disc(K, end + 0.02, -0.53, 0.0165, m);
      for (let i = 0; i < 6; i++) disc(K, -0.5445 - i * 0.0115, -0.5395 - i * 0.0115, 0.0235, m, AX, 0.0012);
      disc(K, end + 0.03, end + 0.036, 0.0225, P.orange);
    }
    // The crown.
    disc(K, end, end + (L > 0.2 ? 0.024 : 0.03), L > 0.2 ? 0.0195 : 0.0225, m, AX, 0.003);
    bore(K, end - 0.0004, 0.0092);
    K.z([[0.0092, 0], [0.0118, 0], [0.0118, 0.0008], [0.0092, 0.0008]], P.brass, end - 0.0006, AX, 24);
    if (o.own) K.mark(print('СВОЙ СЛИТОК', {w: 320, h: 48, bg: '#cfd2d2', fg: '#3a3d3f'}), 0.052, 0.0078, [-0.0198, 0.03, -0.541], '-x', P.titan);
  },
  cell(K, o) {
    const L = o.len, top = -0.02, bot = top - L, big = L > 0.16;
    K.box([-0.0165, bot + 0.006, -0.164], [0.0165, top, -0.096], P.slate, 0.005);
    K.box([-0.0178, bot + 0.022, -0.166], [0.0178, bot + 0.03, -0.094], P.graph, 0.002);
    K.box([-0.019, bot, -0.168], [0.019, bot + 0.012, -0.092], big ? P.violet.c && P.orange : P.orange, 0.004);
    for (const z of [-0.15, -0.11]) K.box([-0.006, top - 0.002, z - 0.005], [0.006, top + 0.004, z + 0.005], P.brass, 0.001);
    both((s) => {
      K.box([s * 0.0168 - 0.0006, bot + 0.04, -0.158], [s * 0.0168 + 0.0006, top - 0.012, -0.146], P.dark, 0.0004);
      const n = big ? 6 : 4, h = (top - 0.016 - bot - 0.044) / n;
      for (let i = 0; i < n; i++) K.box([s * 0.0174 - 0.0004, bot + 0.044 + i * h, -0.1555], [s * 0.0174 + 0.0004, bot + 0.044 + i * h + h * 0.72, -0.1485], P.on, 0.0002);
      K.mark(print(big ? '54' : '36', {w: 128, h: 96, bg: '#46505a', fg: '#eef3f6', weight: 800}), 0.036, 0.027, [s * 0.0168, top - 0.042, -0.122], s < 0 ? '-x' : 'x', P.slate);
    });
  },
  sight(K) {
    mount(K);
    const o = [[-0.021, 0.094], [-0.027, 0.1], [-0.027, 0.15], [-0.021, 0.157], [0.021, 0.157], [0.027, 0.15], [0.027, 0.1], [0.021, 0.094]];
    K.add(pull(o, 0.05, 0.002, [[[-0.019, 0.101], [-0.0215, 0.104], [-0.0215, 0.147], [-0.019, 0.151], [0.019, 0.151], [0.0215, 0.147], [0.0215, 0.104], [0.019, 0.101]]]), P.graph, {p: [0, 0, -0.1]});
    K.box([-0.012, 0.1572, -0.122], [0.012, 0.1592, -0.078], P.orange, 0.0008);
    K.box([-0.004, 0.0992, -0.112], [0.004, 0.1022, -0.102], P.on, 0.0006);
  },
  scope(K) {
    mount(K);
    K.z([[0, 0], [0.024, 0], [0.026, 0.002], [0.026, 0.03], [0.0185, 0.044], [0.0185, 0.158], [0.022, 0.166], [0.022, 0.19], [0.02, 0.192], [0, 0.192]], P.graph, -0.2, [0, 0.128], 32);
    for (const z of [-0.142, -0.074]) { disc(K, z, z + 0.016, 0.0212, P.gun, [0, 0.128]); K.box([-0.009, 0.088, z], [0.009, 0.112, z + 0.016], P.gun, 0.001); }
    K.add(new THREE.CircleGeometry(0.021, 28), {c: 0x6a45c8, r: 0.05, m: 0.3, g: 0.5}, {r: [0, PI, 0], p: [0, 0.128, -0.2006]});
    K.add(new THREE.CircleGeometry(0.0172, 28), {c: 0x18323c, r: 0.05, m: 0.4, g: 0.25}, {p: [0, 0.128, -0.0074]});
    K.add(cyl(0.0095, 0.013, 0.0015, 18), P.steel, {p: [0, 0.1455, -0.102]}); K.add(cyl(0.006, 0.0022, 0.0008, 14), P.orange, {p: [0, 0.1583, -0.102]});
  },
  silencer(K, o) {
    const m = metalOf(o.own);
    K.z([[0, 0], [0.02, 0], [0.0235, 0.004], [0.0235, 0.03], [0.0215, 0.032], [0.0215, 0.036], [0.0235, 0.038], [0.0235, 0.118], [0.0215, 0.12], [0.0215, 0.124], [0.0235, 0.126], [0.0235, 0.142], [0.02, 0.146], [0, 0.146]], m, -0.085, [0, 0], 36);
    K.add(pull(circle(0, 0, 0.0245, 12), 0.024, 0.002), P.graph, {p: [0, 0, 0.073]});
    bore(K, -0.0855, 0.008, [0, 0]); disc(K, -0.002, 0.004, 0.0242, P.orange, [0, 0]);
  },

  p_body(K, o) {
    const m = metalOf(o.own);
    side(K, [[-0.045, 0.05], [-0.052, 0.042], [-0.052, 0.012], [-0.034, 0.003], [0.092, 0.003], [0.099, 0.01], [0.099, 0.046], [0.093, 0.052]], 0.029, m, 0.0025);
    both((s) => {
      side(K, [[-0.026, 0.045], [-0.03, 0.014], [0.05, 0.01], [0.062, 0.02], [0.062, 0.045]], 0.0036, P.white, 0.0012, s * 0.0152);
      side(K, [[-0.012, -0.012], [-0.05, -0.012], [-0.064, -0.088], [-0.02, -0.092]], 0.0036, P.rubber, 0.0012, s * 0.0138);
      K.box([s * 0.0154 - 0.0006, 0.026, -0.09], [s * 0.0154 + 0.0006, 0.031, -0.072], P.cyan, 0.0004);
    });
    side(K, [[0.006, 0.006], [-0.05, 0.006], [-0.072, -0.092], [-0.066, -0.1], [-0.02, -0.102], [-0.012, -0.094], [0.001, -0.02]], 0.0255, P.graph, 0.003);
    K.add(tube([[0, 0.003, -0.058], [0, -0.022, -0.056], [0, -0.03, -0.042], [0, -0.029, -0.006]], 0.0028, 16, 8), P.steel);
    side(K, [[0.024, 0.004], [0.016, 0.004], [0.014, -0.01], [0.019, -0.021], [0.022, -0.02], [0.02, -0.01]], 0.006, P.orange, 0.0008);
    K.box([-0.008, 0.051, 0.03], [0.008, 0.058, 0.04], P.graph, 0.001); K.box([-0.0025, 0.051, -0.094], [0.0025, 0.058, -0.086], P.on, 0.0006);
    K.box([-0.021, 0.004, -0.068], [-0.0145, 0.016, -0.05], P.steel, 0.001);
    K.mark(print('ИСКРА', {w: 256, h: 64, bg: '#e6eaed', fg: '#20262b', weight: 800}), 0.05, 0.0125, [-0.0172, 0.03, -0.018], '-x', P.white);
  },
  p_coil(K) { disc(K, -0.108, -0.1, 0.0205, P.gun); disc(K, -0.165, -0.157, 0.0205, P.gun); winding(K, -0.156, -0.109, 0.018); prods(K); },
  p_coil_strong(K) {
    disc(K, -0.108, -0.1, 0.0205, P.gun); disc(K, -0.165, -0.157, 0.0205, P.gun); winding(K, -0.121, -0.109, 0.018); winding(K, -0.156, -0.144, 0.018);
    crystal(K, -0.144, -0.121, 0.0125, AX); prods(K);
  },
  p_barrel(K, o) {
    const m = metalOf(o.own), end = -0.18 - o.len;
    K.z([[0, 0], [0.0085, 0], [0.0085, 0.02], [0, 0.02]], P.brass, -0.18, AX, 16);
    K.add(pull(circle(0, 0, 0.0165, 12), 0.02, 0.0015), P.graph, {p: [0, 0.03, -0.186]});
    disc(K, end, -0.196, 0.0112, m); disc(K, end, end + 0.014, 0.0142, m); disc(K, end + 0.02, end + 0.024, 0.0126, P.orange);
    bore(K, end - 0.0004, 0.0068);
  },
  p_cell(K) {
    K.box([-0.0095, -0.098, 0.006], [0.0095, -0.012, 0.036], P.slate, 0.003); K.box([-0.0125, -0.107, 0.0], [0.0125, -0.097, 0.044], P.orange, 0.003);
    for (let i = 0; i < 3; i++) K.box([-0.0104, -0.086 + i * 0.022, 0.018], [-0.0094, -0.07 + i * 0.022, 0.024], P.on, 0.0003);
    K.box([-0.004, -0.013, 0.014], [0.004, -0.008, 0.028], P.brass, 0.001);
  },

  // ---- modules
  case(K, o) {
    const hv = o.id === 'case_h', m = o.own ? P.titan : hv ? P.gun : P.panel, t = hv ? 0.014 : 0.01;
    K.box([-0.13, 0, -0.22], [0.13, 0.014, 0.22], m, 0.003);
    for (const s of [-1, 1]) { K.box([s > 0 ? 0.13 - t : -0.13, 0.01, -0.22], [s > 0 ? 0.13 : -0.13 + t, 0.134, 0.22], m, 0.003); K.box([-0.13 + t, 0.01, s > 0 ? 0.22 - t : -0.22], [0.13 - t, 0.134, s > 0 ? 0.22 : -0.22 + t], m, 0.003); }
    K.box([-0.114, 0.0135, -0.204], [0.114, 0.016, 0.204], P.dark, 0.001);
    for (const x of [-1, 1]) for (const z of [-1, 1]) { K.add(cyl(0.011, 0.118, 0.001, 16), P.steel, {p: [x * 0.112, 0.014, z * 0.19]}); K.box([x > 0 ? 0.112 : -0.133, -0.002, z > 0 ? 0.192 : -0.223], [x > 0 ? 0.133 : -0.112, hv ? 0.128 : 0.03, z > 0 ? 0.223 : -0.192], hv ? P.orange : P.graph, 0.004); }
    if (hv) for (const z of [-0.12, -0.04, 0.04]) K.box([-0.1335, 0.03, z - 0.006], [-0.129, 0.12, z + 0.006], P.graph, 0.0015);
    K.box([-0.136, 0.008, 0.1], [-0.128, 0.034, 0.142], P.steel, 0.0015);
    // The socket of the machine it will serve.
    K.box([0.128, 0.04, -0.05], [0.138, 0.09, 0.05], P.graph, 0.003); for (let i = 0; i < 4; i++) K.x([[0, 0], [0.006, 0], [0.006, 0.006], [0, 0.006]], P.brass, 0.136, [0.065, -0.03 + i * 0.02], 14);
    K.mark(print(hv ? 'СИЛОВОЙ КОРПУС' : 'МЕХЦЕХ «СЕВЕР»', {w: 420, h: 72, bg: '#e6eaed', fg: '#20262b', bar: '#e8752a', align: 'left'}), 0.14, 0.024, [-0.1334, 0.1, hv ? 0.13 : -0.02], '-x', P.white);
  },
  cover(K, o) {
    K.box([-0.13, 0.134, -0.22], [0.13, 0.146, 0.22], P.white, 0.003); K.box([-0.092, 0.145, -0.165], [0.092, 0.156, 0.165], P.panel, 0.004);
    for (const x of [-1, 1]) for (const z of [-1, 1]) K.add(cyl(0.013, 0.008, 0.001, 18), P.graph, {p: [x * 0.115, 0.1455, z * 0.19]});
    for (let i = 0; i < 7; i++) K.box([0.03, 0.1555, -0.13 + i * 0.018], [0.08, 0.1572, -0.122 + i * 0.018], P.dark, 0.0006);
    K.box([-0.02, 0.1555, 0.04], [0.082, 0.1575, 0.15], P.orange, 0.001);
    K.mark(print(o.label ?? 'МОДУЛЬ', {w: 512, h: 120, bg: '#e6eaed', fg: '#20262b', weight: 800}), 0.2, 0.047, [-0.058, 0.1566, -0.03], 'y', P.white, -PI / 2);
  },
  board(K) {
    K.box([-0.1, 0.094, 0.09], [0.1, 0.0985, 0.192], P.pcb, 0.0008);
    for (const [x, z, w, d, h] of [[-0.05, 0.14, 0.044, 0.044, 0.008], [0.01, 0.12, 0.026, 0.02, 0.006], [0.01, 0.158, 0.026, 0.02, 0.006], [0.062, 0.14, 0.03, 0.05, 0.012]]) K.box([x - w / 2, 0.098, z - d / 2], [x + w / 2, 0.098 + h, z + d / 2], P.dark, 0.001);
    for (let i = 0; i < 4; i++) K.add(cyl(0.006, 0.016, 0.001, 14), i % 2 ? P.white : P.blue, {p: [0.034, 0.098, 0.106 + i * 0.022]});
    for (let i = 0; i < 12; i++) K.box([-0.09 + i * 0.015, 0.0975, 0.186], [-0.081 + i * 0.015, 0.0995, 0.196], P.brass, 0.0004);
    K.box([-0.088, 0.098, 0.1], [-0.08, 0.102, 0.108], P.on, 0.001); K.box([-0.072, 0.098, 0.1], [-0.064, 0.102, 0.108], P.amber, 0.001);
  },
  // The crystal stands in a brass cup, tall enough to look out of the cover.
  board_x(K) {
    SHAPES.board(K);
    K.add(lathe([[0, 0], [0.02, 0], [0.02, 0.058], [0.018, 0.062], [0.015, 0.06], [0.015, 0.012], [0, 0.012]], 28), P.brass, {p: [0.034, 0.098, 0.115]});
    K.add(lathe([[0, 0], [0.008, 0], [0.013, 0.012], [0.013, 0.05], [0.006, 0.066], [0, 0.066]], 6), P.violet, {p: [0.034, 0.108, 0.115]});
  },
  core_air(K) {
    K.box([-0.1, 0.017, -0.19], [0.1, 0.03, 0.07], P.slate, 0.003);
    for (const s of [-1, 1]) {
      K.z([[0, 0], [0.02, 0.002], [0.036, 0.012], [0.042, 0.028], [0.042, 0.212], [0.036, 0.228], [0.018, 0.238], [0.012, 0.24], [0.012, 0.252], [0, 0.252]], P.white, -0.192, [s * 0.047, 0.076], 32);
      for (const z of [-0.15, 0.002]) disc(K, z, z + 0.014, 0.0432, P.blue, [s * 0.047, 0.076]);
      disc(K, 0.058, 0.066, 0.016, P.brass, [s * 0.047, 0.076]);
    }
    K.add(tube([[-0.047, 0.076, 0.062], [-0.047, 0.1, 0.075], [0, 0.112, 0.076], [0.047, 0.1, 0.075], [0.047, 0.076, 0.062]], 0.005, 24, 8), P.brass);
    K.add(cyl(0.014, 0.012, 0.002, 18), P.orange, {p: [0, 0.114, 0.076]}); boss(K);
  },
  core_water(K) {
    K.box([-0.098, 0.017, -0.195], [0.098, 0.028, 0.075], P.slate, 0.003);
    for (let i = 0; i < 10; i++) K.box([-0.086, 0.026, -0.186 + i * 0.0245], [0.086, 0.12, -0.169 + i * 0.0245], i % 2 ? P.blue : P.white, 0.002);
    for (const x of [-0.055, 0.055]) K.z([[0, 0], [0.009, 0], [0.009, 0.262], [0, 0.262]], P.steel, -0.194, [x, 0.127], 14);
    both((s) => K.z([[0, 0], [0.005, 0], [0.005, 0.258], [0, 0.258]], P.brass, -0.192, [s * 0.091, 0.075], 12)); boss(K);
  },
  core_frame(K) {
    K.box([-0.098, 0.017, -0.195], [0.098, 0.028, 0.075], P.slate, 0.003);
    for (let i = 0; i < 5; i++) { const w = 0.088 - i * 0.013, y = 0.04 + i * 0.019; K.add(tube([[-w, y, 0.066], [-w, y, -0.12], [-w * 0.7, y, -0.178], [0, y, -0.188], [w * 0.7, y, -0.178], [w, y, -0.12], [w, y, 0.066]], 0.0062, 40, 10), i % 2 ? P.orange : P.steel); }
    for (const x of [-0.088, 0.088]) K.box([x - 0.012, 0.028, 0.04], [x + 0.012, 0.128, 0.072], P.graph, 0.003); boss(K);
  },
  core_motor(K) {
    K.box([-0.1, 0.017, -0.195], [0.1, 0.034, 0.075], P.steel, 0.002);
    for (let i = 0; i < 18; i++) K.box([-0.098, 0.03, -0.19 + i * 0.0146], [0.098, 0.052, -0.187 + i * 0.0146], P.steel, 0.0006);
    for (let i = 0; i < 3; i++) { const z = -0.145 + i * 0.084; K.box([-0.07, 0.052, z - 0.032], [0.07, 0.082, z + 0.032], P.dark, 0.004); for (const x of [-0.045, 0, 0.045]) K.add(cyl(0.008, 0.01, 0.001, 6), P.brass, {p: [x, 0.082, z]}); }
    for (const x of [-0.045, 0, 0.045]) K.box([x - 0.01, 0.09, -0.18], [x + 0.01, 0.096, 0.058], P.copper, 0.001);
    K.add(tube([[0.045, 0.098, 0.05], [0.05, 0.118, 0.066], [0.086, 0.11, 0.07], [0.092, 0.05, 0.07]], 0.006, 20, 8), P.orange); boss(K);
  },
  core_plate(K) {
    const holes = [];
    for (let i = 0; i < 7; i++) for (let j = 0; j < 9; j++) { const x = -0.081 + i * 0.027, y = -0.112 + j * 0.0262 + (i % 2 ? 0.0131 : 0); if (Math.abs(y) < 0.119) holes.push(circle(x, y, 0.0132, 6)); }
    K.add(pull([[-0.099, -0.132], [0.099, -0.132], [0.099, 0.132], [-0.099, 0.132]], 0.092, 0.0015, holes), P.gun, {r: [-PI / 2, 0, 0], p: [0, 0.07, -0.058]});
    K.box([-0.1, 0.017, -0.192], [0.1, 0.025, 0.076], P.graph, 0.002);
    both((s) => K.box([s * 0.1 - 0.004, 0.03, -0.17], [s * 0.1 + 0.004, 0.05, 0.05], P.orange, 0.002)); boss(K);
  },
  core_cell(K) {
    K.box([-0.1, 0.017, -0.195], [0.1, 0.03, 0.075], P.slate, 0.003);
    for (let i = 0; i < 3; i++) both((s) => { const z = -0.148 + i * 0.087, x = s * 0.047; K.add(cyl(0.04, 0.078, 0.003, 28), P.white, {p: [x, 0.03, z]}); K.add(ring(0.03, 0.0408, 0.012, 0.001), P.green, {p: [x, 0.076, z]}); K.add(cyl(0.012, 0.008, 0.001, 18), P.brass, {p: [x, 0.106, z]}); });
    both((s) => K.box([s * 0.047 - 0.007, 0.112, -0.16], [s * 0.047 + 0.007, 0.116, 0.036], P.copper, 0.001)); boss(K);
  },
  core_thrust(K) {
    K.box([-0.1, 0.017, -0.195], [0.1, 0.03, 0.075], P.slate, 0.003);
    const at = [0, 0.078];
    for (const z of [-0.18, 0.012]) { winding(K, z, z + 0.05, 0.043, at, P.copper, 0.02); disc(K, z - 0.006, z, 0.047, P.gun, at); disc(K, z + 0.05, z + 0.056, 0.047, P.gun, at); }
    crystal(K, -0.12, 0.004, 0.026, at);
    for (let i = 0; i < 4; i++) { const a = PI / 4 + i * PI / 2, c = Math.cos(a), s = Math.sin(a); K.add(tube([[c * 0.043, 0.078 + s * 0.043, -0.13], [c * 0.031, 0.078 + s * 0.031, -0.058], [c * 0.043, 0.078 + s * 0.043, 0.012]], 0.0035, 14, 8), P.brass); }
    boss(K);
  },
  core_heat(K) {
    K.box([-0.1, 0.017, -0.195], [0.1, 0.034, 0.075], P.copper, 0.002);
    for (let i = 0; i < 30; i++) K.box([-0.092, 0.05, -0.19 + i * 0.0088], [0.092, 0.126, -0.1882 + i * 0.0088], P.steel, 0.0005);
    for (const x of [-0.07, -0.035, 0, 0.035, 0.07]) K.add(tube([[x, 0.036, 0.066], [x, 0.036, -0.17], [x, 0.05, -0.2], [x, 0.074, -0.2], [x, 0.09, -0.17], [x, 0.09, 0.074]], 0.0062, 44, 10), P.copper); boss(K);
  },
};
function rods(K) { for (const a of [90, 210, 330]) K.z([[0, 0], [0.0028, 0], [0.0028, 0.15], [0, 0.15]], P.steel, -0.46, [Math.cos(a * D) * 0.0312, 0.03 + Math.sin(a * D) * 0.0312], 10); K.box([-0.037, 0.021, -0.324], [-0.03, 0.039, -0.298], P.steel, 0.0015); }
function prods(K) { for (const a of [90, 210, 330]) K.z([[0, 0], [0.0018, 0], [0.0018, 0.054], [0, 0.054]], P.steel, -0.16, [Math.cos(a * D) * 0.0188, 0.03 + Math.sin(a * D) * 0.0188], 8); K.box([-0.0225, 0.024, -0.108], [-0.018, 0.036, -0.092], P.steel, 0.001); }
function guard(K, trim = P.white) {
  K.add(pull([[-0.037, 0.006], [-0.037, -0.018], [-0.026, -0.034], [0.026, -0.034], [0.037, -0.018], [0.037, 0.006], [0.0325, 0.006], [0.0325, -0.0155], [0.023, -0.029], [-0.023, -0.029], [-0.0325, -0.0155], [-0.0325, 0.006]], 0.142, 0.0014), P.graph, {p: [0, 0, -0.385]});
  for (let i = 0; i < 8; i++) K.box([-0.02, -0.0365, -0.448 + i * 0.0165], [0.02, -0.033, -0.44 + i * 0.0165], P.rubber, 0.001);
  both((s) => K.box([s * 0.0372 - 0.001, -0.012, -0.44], [s * 0.0372 + 0.001, -0.004, -0.334], trim, 0.0006));
}
function mount(K) {
  K.box([-0.0145, 0.0765, -0.15], [0.0145, 0.0945, -0.05], P.graph, 0.002);
  for (const z of [-0.066, -0.134]) K.box([-0.0215, 0.0765, z - 0.009], [-0.013, 0.0885, z + 0.009], P.gun, 0.0015);
}
/** Two legs under the coil: `y`, `z` their hinge, `L` how far they go forward; `back`: pushed in and turned back past the cell. */
function legs(K, x, y, z, L, r, back = false) {
  both((s) => {
    const at = [s * x, y], n = back ? 0.2 : L;
    K.z([[0, 0], [r, 0], [r, n], [0, n]], P.steel, back ? z : z - n, at, 14);
    K.z([[0, 0], [r + 0.0018, 0], [r + 0.0018, 0.1], [0, 0.1]], P.gun, back ? z + 0.02 : z - 0.12, at, 14);
    K.z([[0, 0], [0.0088, 0], [0.0088, 0.028], [0, 0.028]], P.rubber, back ? z + n - 0.018 : z - n - 0.012, at, 14);
  });
}
/** The tongue by which a butt sits in its body (seen when it is off). */
function tenon(K, z) { K.box([-0.0095, 0.008, z - 0.026], [0.0095, 0.046, z + 0.006], P.steel, 0.0015); K.box([-0.0105, 0.02, z - 0.02], [0.0105, 0.03, z - 0.01], P.brass, 0.001); }
/** The latch of the butt at the body's back, closed: an orange lever on the left. */
function stockLatch(K, z = 0.094, x = -0.0265, y = 0.02) {
  K.x([[0, 0], [0.0062, 0], [0.0062, 0.005], [0.005, 0.006], [0, 0.006]], P.steel, x - 0.005, [y, z], 18);
  K.box([x - 0.0045, y - 0.0045, z - 0.03], [x + 0.0005, y + 0.0045, z + 0.002], P.orange, 0.0015);
}
/** The counter of a carbine: the pin that its leaf opens about (the weapon's axes), the size of the leaf, how far it opens toward the eyes. */
export const COUNTER = {at: [-0.0346, 0.05, 0.0442], w: 0.06, h: 0.032, open: 0.55};
const LCD = {c: 0x0b161b, r: 0.14, m: 0.25};
/** Its seat in the left side of the body, with the same dark face: the leaf that stands open in the hands lies here in a pack, on the back, on the ground. */
function counterSeat(K) {
  const {at: [x, y, z], w, h} = COUNTER;
  K.box([x, y - h / 2 - 0.0015, z - w - 0.0015], [-0.0245, y + h / 2 + 0.0015, z + 0.0015], P.graph, 0.002);
  K.box([x - 0.0004, y - h / 2 + 0.002, z - w + 0.002], [x + 0.0004, y + h / 2 - 0.002, z - 0.005], LCD, 0);
  for (const s of [-1, 1]) K.add(cyl(0.0023, 0.007, 0.0004, 12), P.steel, {p: [x - 0.0006, y + s * 0.0105 - 0.0035, z - 0.0004]});
}
/** The leaf itself, its zero on the pin, its free end forward: a thin case with an orange lip for the thumb. Its screen is of `gun.mjs`. */
export const counterLeaf = () => once('counter:leaf', () => {
  const {w, h} = COUNTER, K = new Kit();
  K.box([-0.0028, -h / 2, -w], [0, h / 2, -0.0014], P.graph, 0.0009);
  K.box([-0.0032, -0.0055, -w - 0.0018], [0.0002, 0.0055, -w + 0.001], P.orange, 0.0007);
  K.add(cyl(0.0021, 0.0135, 0.0004, 12), P.steel, {p: [-0.0006, -0.00675, -0.0004]});
  return K.merge();
});
/** The hinge at the body's front, on its right: the pin with the body's leaf, and the leaf that goes with the front half. */
export const HINGE = {x: 0.0395, z: -0.302};
function knuckle(K) {
  K.box([0.0275, 0.008, -0.296], [0.0345, 0.052, -0.262], P.steel, 0.0015);
  for (const y of [0.013, 0.047]) K.add(cyl(0.0036, 0.0022, 0.0006, 10), P.dark, {r: [0, 0, -PI / 2], p: [0.0345, y, -0.272]});
  for (const [y0, h] of [[0.006, 0.014], [0.04, 0.014]]) K.add(cyl(0.0062, h, 0.0008, 18), P.steel, {p: [HINGE.x, y0, HINGE.z]});
  K.add(cyl(0.0034, 0.056, 0.0008, 12), P.orange, {p: [HINGE.x, 0.002, HINGE.z]});
  K.box([0.0335, 0.008, -0.302], [HINGE.x, 0.019, -0.29], P.steel, 0.001); K.box([0.0335, 0.041, -0.302], [HINGE.x, 0.052, -0.29], P.steel, 0.001);
}
function leaf(K) {
  K.add(cyl(0.0062, 0.0192, 0.0008, 18), P.steel, {p: [HINGE.x, 0.0204, HINGE.z]});
  K.box([0.0335, 0.021, -0.338], [HINGE.x + 0.0025, 0.039, -0.302], P.steel, 0.0012);
}
function boss(K) { K.box([-0.108, 0.08, -0.066], [-0.09, 0.1, -0.034], P.steel, 0.002); }
void cell; void FONT; void box;
Object.assign(SHAPES, longShapes({side, both, winding, disc, crystal, screwX, bore, mount, legs, tenon, stockLatch, AX}));

/** The merged geometry of a part: {def, id, own, label}; `open`: without what a hand moves on it; `piece`: only this piece of a body (`bare`, `stock`, `leaf`, `legs`, `back`). */
export function partGeo(id, def, {own = false, label = null, open = false, piece = null} = {}) {
  return once(`part:${id}:${own ? 1 : 0}:${label ?? ''}${open ? ':open' : ''}${piece ? `:${piece}` : ''}`, () => {
    const K = new Kit();
    SHAPES[def.shape](K, {id, own, len: def.len ?? 0, label, open, piece});
    // A silencer is drawn round its own middle: its seat hangs on the barrel's end.
    if (def.on !== 'barrel') K.all({p: def.c.map((v) => -v)});
    return K.merge();
  });
}
export const partMesh = (id, def, o) => new THREE.Mesh(partGeo(id, def, o), solid());

/** Where a part's seat is in the thing's axes; a silencer's hangs on the barrel's end. */
export function seatOf(data, parts, id) {
  const def = data.parts[id];
  if (def.on !== 'barrel') return def.c;
  const b = parts.map((p) => data.parts[p]).find((p) => p.slot === 'barrel');
  return [def.c[0], def.c[1], -(b?.base ?? 0.5) - (b?.len ?? 0.27) + def.c[2]];
}
/** Where a fastener is in the thing's axes. */
export function fixAt(data, parts, id, i) {
  const def = data.parts[id], f = def.fix[i];
  if (def.on !== 'barrel') return f.at;
  const s = seatOf(data, parts, id);
  return [f.at[0], f.at[1], s[2] - def.c[2] + f.at[2]];
}

// ---------- the fasteners that move ----------

/** A lever, a screw or a mark on a sleeve, at its own zero. */
export function fixGeo(k, up = false) {
  return once(`fix:${k}:${up ? 1 : 0}`, () => {
    const K = new Kit();
    if (k === 'latch') {
      K.x([[0, 0], [0.0062, 0], [0.0062, 0.005], [0.005, 0.006], [0, 0.006]], P.steel, -0.005, [0, 0], 18);
      K.box([-0.0045, -0.0045, -0.03], [0.0005, 0.0045, 0.002], P.orange, 0.0015); K.box([-0.0075, -0.0055, -0.033], [0.0005, 0.0055, -0.024], P.orange, 0.002);
    } else if (k === 'screw') {
      const h = up ? {p: [0, 0, 0]} : {r: [0, 0, PI / 2]};
      K.add(pull(circle(0, 0, 0.0072, 6), 0.0055, 0.0008), P.steel, {r: [-PI / 2, 0, 0], p: [0, 0.0028, 0]}); K.add(cyl(0.0036, 0.0008, 0.0003, 6), P.dark, {p: [0, 0.0055, 0]}); K.add(cyl(0.0032, 0.014, 0.0004, 10), P.steel, {p: [0, -0.013, 0]});
      K.all(h);
    } else {
      // The sleeve's tightening key: an orange tab round the axis of the bore.
      K.add(pull([[-0.0285, -0.006], [-0.0235, -0.007], [-0.0235, 0.007], [-0.0285, 0.006]], 0.022, 0.001), P.orange, null);
      K.add(pull(circle(0, 0, 0.0252, 40), 0.006, 0.0008, [circle(0, 0, 0.0238, 40)]), P.orange, {p: [0, 0, 0.011]});
    }
    return K.merge();
  });
}

// ---------- whole things ----------

/** One geometry of an assembled weapon or module: `ids` its parts, `own` a set of the player's own. */
export function wholeGeo(data, ids, own = new Set(), label = null, open = false) {
  const key = `whole:${ids.join(',')}:${[...own].join(',')}:${label ?? ''}${open ? ':open' : ''}`;
  return once(key, () => {
    const K = new Kit();
    for (const id of ids) {
      const def = data.parts[id], s = seatOf(data, ids, id);
      const g = partGeo(id, def, {own: own.has(id), label: def.shape === 'cover' ? label : null, open}).clone().translate(...s);
      K.list.push(g);
      def.fix.forEach((f, i) => {
        const a = fixAt(data, ids, id, i), c = f.k === 'turn' ? [0, a[1], a[2]] : a;
        const m = fixGeo(f.k, def.shape === 'cover').clone();
        if (f.k === 'turn') m.rotateZ(-PI / 3);
        K.list.push(m.translate(...c));
      });
    }
    return K.merge();
  });
}
/** The parts of a made weapon (its passport) as `wholeGeo` wants them. */
export function wholeOf(data, module, open = false) {
  if (module?.type === 'weapon' && module.parts) {
    const order = data.weapons[module.weapon ?? 'carbine'].slots.map((s) => s.slot);
    const ps = order.map((s) => module.parts[s]).filter((p) => p?.id);
    return wholeGeo(data, ps.map((p) => p.id), new Set(ps.filter((p) => p.own).map((p) => p.id)), null, open);
  }
  if (module?.type === 'module' && data.modules[module.module]) {
    const m = data.modules[module.module], ids = m.parts.map((id) => (id === 'board' ? module.board ?? id : id));
    return wholeGeo(data, ids, module.own ? new Set(ids.slice(0, 1)) : new Set(), m.name.toUpperCase());
  }
  if (module?.type === 'part' && data.parts[module.part]) return partGeo(module.part, data.parts[module.part], {own: !!module.own});
  return null;
}

/** An ingot 6 kg, a case of a crystal: material at the bench. */
export function stockGeo(good, own = false) {
  return once(`stock:${good}:${own ? 1 : 0}`, () => {
    const K = new Kit();
    if (good === 'crystal') {
      K.box([-0.05, 0, -0.035], [0.05, 0.03, 0.035], P.dark, 0.004); K.box([-0.042, 0.029, -0.028], [0.042, 0.032, 0.028], P.rubber, 0.001);
      K.add(lathe([[0, 0], [0.006, 0], [0.011, 0.008], [0.011, 0.052], [0.006, 0.06], [0, 0.06]], 6), P.violet, {r: [0, 0, PI / 2], p: [0.03, 0.043, 0]});
    } else {
      const c = good === 'alloy' ? {c: own ? 0xd9dcde : 0xa9b8d2, r: 0.3, m: 0.92} : {c: 0xaeb4ba, r: 0.36, m: 0.9};
      K.add(pull([[-0.034, 0], [0.034, 0], [0.026, 0.042], [-0.026, 0.042]], 0.2, 0.004), c);
      K.box([-0.017, 0.0415, -0.05], [0.017, 0.0428, 0.05], good === 'alloy' ? P.blue : P.graph, 0.0006);
      K.mark(print(own ? 'СВОЙ 6 КГ' : good === 'alloy' ? 'СПЛАВ 6 КГ' : 'СТАЛЬ 6 КГ', {w: 256, h: 72, bg: good === 'alloy' ? '#2f7fc4' : '#2c3238', fg: '#ffffff'}), 0.094, 0.0265, [0, 0.0431, 0], 'y', {c: 0xffffff, r: 0.5}, -PI / 2);
    }
    return K.merge();
  });
}
