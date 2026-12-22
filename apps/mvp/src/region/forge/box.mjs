// The shapes of a service box: the body with its sockets and wires, the cover
// that falls open as a tray, the breaker's lever, the keys, the tester's
// probe, and the units inside, each of them whole or with what happened to
// it. Box-local metres: +z looks at the player, +y up.
import * as THREE from 'three';
import {Kit, P, cyl, lathe, pull, circle, tube, print} from './kit.mjs';

const PI = Math.PI;
/** Half the width, half the height, the depth of the body. */
export const W = 0.28, H = 0.15, DEEP = 0.1;
export const SEAT = [[-0.175, 0, 0.05], [-0.005, 0, 0.05], [0.16, 0, 0.045]];
export const BOLTS = [[0.108, 0.078], [0.212, 0.078], [0.108, -0.078], [0.212, -0.078]];
export const SOCK = {a: [-0.335, 0.07, 0.085], b: [-0.335, -0.05, 0.085]};
export const LEVER = [0.325, -0.01, 0.055];
export const SCREEN = {p: [0, 0.345, 0.075], w: 0.62, h: 0.225, tilt: -0.24};
export const KEYS = {test: [-0.205, 0.2, 0.092], patch: [0, 0.2, 0.092], swap: [0.205, 0.2, 0.092]};

const DARK = {c: 0x120d0a, r: 0.95}, SOOT = {c: 0x2a201a, r: 0.95}, CERAMIC = {c: 0xe9e4d8, r: 0.5}, HOT = {c: 0x5b4a8a, r: 0.35, m: 0.85};
const PAPER = {c: 0xe8dcc0, r: 0.9}, MUD = {c: 0x5c4a36, r: 0.95}, TAPE = {c: 0xf2c230, r: 0.7};

export function bodyGeo() {
  const k = new Kit(), w = W, h = H, d = DEEP;
  k.box([-w, -h, 0], [w, h, 0.012], P.slate, 0.003);
  k.box([-w - 0.012, -h - 0.012, 0], [-w, h + 0.012, d], P.white, 0.004); k.box([w, -h - 0.012, 0], [w + 0.012, h + 0.012, d], P.white, 0.004);
  k.box([-w, h, 0], [w, h + 0.012, d], P.white, 0.004); k.box([-w, -h - 0.012, 0], [w, -h, d], P.white, 0.004);
  // Mounting ears, an orange edge, the neck of the screen.
  for (const s of [-1, 1]) for (const y of [-0.1, 0.1]) k.box([s * (w + 0.012) - 0.02, y - 0.02, -0.02], [s * (w + 0.012) + 0.02, y + 0.02, 0.014], P.graph, 0.004);
  k.box([-w - 0.014, h + 0.004, d - 0.018], [w + 0.014, h + 0.016, d + 0.002], P.orange, 0.003);
  k.box([-w - 0.012, h + 0.012, 0.0], [w + 0.012, h + 0.082, d - 0.006], P.graph, 0.006);
  k.box([-0.09, h + 0.06, 0.02], [0.09, h + 0.13, 0.06], P.graph, 0.006);
  // Inside: a bus along the bottom, wires to every unit, the seats.
  k.box([-w + 0.02, -0.128, 0.012], [w - 0.02, -0.112, 0.022], P.copper, 0.002);
  for (const [x, c] of [[SEAT[0][0], P.red], [SEAT[1][0], P.blue], [SEAT[2][0], P.yellow]]) {
    k.add(tube([[x - 0.02, -0.115, 0.02], [x - 0.035, -0.105, 0.04], [x - 0.03, -0.085, 0.03]], 0.0042, 10, 8), c);
    k.add(tube([[x + 0.02, 0.135, 0.016], [x + 0.034, 0.12, 0.036], [x + 0.022, 0.09, 0.03]], 0.0042, 10, 8), c);
    k.box([x - 0.052, -0.09, 0.011], [x + 0.052, 0.09, 0.018], P.graph, 0.003);
  }
  // The sockets' side panel and the breaker's block.
  k.box([-0.378, -0.115, 0.0], [-0.293, 0.13, 0.075], P.graph, 0.008);
  for (const [s, c] of [[SOCK.a, P.yellow], [SOCK.b, P.blue]]) {
    k.z([[0.012, 0], [0.026, 0], [0.028, 0.002], [0.028, 0.008], [0.026, 0.01], [0.012, 0.01], [0.012, 0]], c, 0.075, [s[0], s[1]]);
    k.z([[0, 0], [0.012, 0], [0.012, 0.001], [0, 0.001]], P.bore, 0.077, [s[0], s[1]]);
  }
  k.mark(print('A', {w: 64, h: 64, bg: '#2c3238', fg: '#f2c230', size: 56}), 0.034, 0.034, [SOCK.a[0], SOCK.a[1] + 0.044, 0.0755]);
  k.mark(print('Б', {w: 64, h: 64, bg: '#2c3238', fg: '#6fc3ff', size: 56}), 0.034, 0.034, [SOCK.b[0], SOCK.b[1] + 0.044, 0.0755]);
  k.box([0.293, -0.115, 0.0], [0.36, 0.13, 0.05], P.graph, 0.008);
  k.mark(print('ВКЛ', {w: 128, h: 60, bg: '#2c3238', fg: '#62e08a', size: 46}), 0.056, 0.026, [LEVER[0], 0.108, 0.0506]);
  k.mark(print('ВЫКЛ', {w: 128, h: 60, bg: '#2c3238', fg: '#ff8a7a', size: 46}), 0.056, 0.026, [LEVER[0], -0.095, 0.0506]);
  // The screen's back.
  const s = new Kit();
  s.box([-SCREEN.w / 2 - 0.014, -SCREEN.h / 2 - 0.014, -0.034], [SCREEN.w / 2 + 0.014, SCREEN.h / 2 + 0.014, -0.003], P.graph, 0.008);
  s.box([-SCREEN.w / 2, SCREEN.h / 2 + 0.013, -0.028], [SCREEN.w / 2, SCREEN.h / 2 + 0.018, -0.01], P.orange, 0.002);
  s.all({p: SCREEN.p, r: [SCREEN.tilt, 0, 0]});
  k.take(s);
  return k.merge();
}
/** Hinged along the bottom edge: its zero is on the hinge, it stands up +y. */
export function coverGeo() {
  const k = new Kit(), h = H * 2 + 0.016;
  k.box([-W, 0.002, 0], [W, h, 0.014], P.white, 0.004);
  k.box([-W + 0.02, 0.022, 0.013], [W - 0.02, h - 0.022, 0.018], P.panel, 0.004);
  k.box([-0.075, h - 0.07, 0.016], [0.075, h - 0.045, 0.036], P.graph, 0.006);
  for (const x of [-W + 0.045, W - 0.045]) { k.z([[0, 0], [0.017, 0], [0.019, 0.002], [0.019, 0.008], [0.016, 0.01], [0, 0.01]], P.steel, 0.018, [x, h - 0.045]); k.box([x - 0.012, h - 0.0475, 0.027], [x + 0.012, h - 0.0425, 0.0295], P.bore, 0.001); }
  // The rims make a tray of it when it lies open.
  for (const x of [-W + 0.004, W - 0.016]) k.box([x, 0.02, -0.012], [x + 0.012, h - 0.02, 0.002], P.graph, 0.002);
  k.box([-W + 0.02, 0.03, -0.004], [W - 0.02, h - 0.03, 0.001], P.rubber, 0.001);
  k.mark(print('СНЯТЬ ПИТАНИЕ, ПОТОМ ОТКРЫТЬ', {w: 860, h: 80, bg: '#cdd4d9', fg: '#1b2024', size: 52}), 0.41, 0.038, [0, 0.16, 0.0185]);
  k.mark(print('!', {w: 96, h: 96, bg: '#f2c230', fg: '#1b2024', size: 84}), 0.05, 0.05, [0, 0.085, 0.0186]);
  return k.merge();
}
export function leverGeo() {
  const k = new Kit();
  k.x([[0, 0], [0.018, 0], [0.02, 0.002], [0.02, 0.05], [0.018, 0.052], [0, 0.052]], P.steel, -0.026);
  k.box([-0.008, 0.0, -0.006], [0.008, 0.085, 0.008], P.steel, 0.003);
  k.box([-0.026, 0.07, -0.013], [0.026, 0.115, 0.015], P.orange, 0.008);
  return k.merge();
}
export function boltGeo() {
  const k = new Kit();
  k.add(cyl(0.0105, 0.009, 0.0015, 6), P.steel, {r: [PI / 2, 0, 0]});
  k.z([[0, 0], [0.0055, 0], [0.0055, 0.03], [0, 0.03]], P.steel, -0.028); k.z([[0, 0], [0.0045, 0], [0.0045, 0.0006], [0, 0.0006]], P.bore, 0.0088);
  return k.merge();
}
export function keyGeo(label, bg, fg) {
  const k = new Kit();
  k.box([-0.094, -0.026, 0], [0.094, 0.026, 0.013], P.slate, 0.005);
  k.mark(print(label, {w: 352, h: 88, bg, fg, size: 58}), 0.178, 0.0445, [0, 0, 0.0136]);
  return k.merge();
}
/** The tester's probe: its point at zero, its body along +z, the wire after it. */
export function probeGeo() {
  const k = new Kit();
  k.z([[0, 0], [0.0035, 0.004], [0.0035, 0.05], [0, 0.05]], P.brass, 0);
  k.z([[0, 0], [0.008, 0], [0.011, 0.006], [0.011, 0.02], [0.0095, 0.024], [0.0095, 0.11], [0.006, 0.12], [0, 0.12]], P.yellow, 0.046);
  k.add(tube([[0, 0, 0.166], [0, -0.02, 0.21], [0.05, -0.1, 0.25], [0.14, -0.24, 0.26]], 0.0035, 18, 8), P.dark);
  return k.merge();
}
export function bandGeo() {
  const k = new Kit();
  for (let i = 0; i < 4; i++) k.box([-W - 0.02, -0.1 + i * 0.05, -0.004], [W + 0.02, -0.057 + i * 0.05, DEEP + 0.024], TAPE, 0.004);
  return k.merge();
}

/** One unit, its middle at zero; `bad` shows what happened to it. */
export function unitGeo(id, bad) {
  const k = new Kit();
  const blot = (r, paint, at, h = 0.005) => k.add(lathe([[0, 0], [r, 0], [r * 0.66, h * 0.7], [r * 0.3, h], [0, h]], 16), paint, {p: at, r: [PI / 2, 0, 0]});
  const grip = (y, c = P.graph) => k.add(tube([[-0.024, y, 0.02], [-0.02, y, 0.05], [0.02, y, 0.05], [0.024, y, 0.02]], 0.0052, 14, 8), c);
  switch (id) {
    case 'fuse': {
      k.add(lathe([[0, -0.062], [0.019, -0.062], [0.021, -0.06], [0.021, -0.036], [0.018, -0.034]], 24), P.copper);
      k.add(lathe([[0.018, -0.034], [0.018, 0.034]], 24), bad ? SOOT : CERAMIC);
      k.add(lathe([[0.018, 0.034], [0.021, 0.036], [0.021, 0.06], [0.019, 0.062], [0, 0.062]], 24), P.copper);
      k.box([-0.012, -0.022, 0.0135], [0.012, 0.022, 0.0195], bad ? DARK : {c: 0xffc470, r: 0.2, g: 0.35}, 0.002);
      if (bad) { k.box([-0.0012, -0.021, 0.0195], [0.0012, -0.007, 0.0205], P.copper, 0.0005); k.box([-0.0012, 0.009, 0.0195], [0.0012, 0.021, 0.0205], P.copper, 0.0005); } else k.box([-0.0012, -0.021, 0.0195], [0.0012, 0.021, 0.0205], P.brass, 0.0005);
      for (const y of [-0.05, 0.05]) k.box([-0.027, y - 0.007, -0.03], [0.027, y + 0.007, -0.004], P.copper, 0.002);
      break;
    }
    case 'contact': {
      k.box([-0.036, -0.05, -0.03], [0.036, 0.05, 0.022], bad ? {c: 0xa2562a, r: 0.7} : P.orange, 0.007);
      for (const y of [-0.03, 0, 0.03]) k.box([-0.028, y - 0.0065, 0.02], [0.028, y + 0.0065, 0.026], y === 0 && bad ? DARK : P.brass, 0.0015);
      grip(-0.002, bad ? SOOT : P.graph);
      if (bad) { blot(0.03, DARK, [0.012, 0.018, 0.0205], 0.0065); blot(0.017, SOOT, [-0.022, -0.028, 0.0205], 0.008); k.box([0.028, 0.002, -0.02], [0.041, 0.034, 0.012], SOOT, 0.006); }
      break;
    }
    case 'bearing': {
      k.add(pull([[-0.062, -0.088], [0.062, -0.088], [0.062, 0.088], [-0.062, 0.088]], 0.022, 0.003, [circle(0, 0, 0.046, 30)]), P.gun, {p: [0, 0, -0.012]});
      k.z([[0.034, 0], [0.046, 0], [0.046, 0.03], [0.034, 0.03], [0.034, 0]], bad ? HOT : P.steel, -0.018); k.z([[0.013, 0], [0.022, 0], [0.022, 0.032], [0.013, 0.032], [0.013, 0]], bad ? MUD : P.steel, -0.018);
      for (let i = 0; i < 9; i++) { if (bad && (i === 2 || i === 3)) continue; const a = i / 9 * PI * 2; k.add(new THREE.SphereGeometry(0.0072, 12, 8), bad && i % 2 ? MUD : P.steel, {p: [Math.cos(a) * 0.028, Math.sin(a) * 0.028, 0.004]}); }
      if (bad) { blot(0.013, DARK, [0.012, 0.024, 0.008]); k.box([-0.05, 0.05, -0.0015], [0.01, 0.058, 0.0015], MUD, 0.001); }
      break;
    }
    case 'cell': case 'key': {
      const cell = id === 'cell';
      k.box([-0.062, -0.088, -0.026], [0.062, 0.088, cell ? 0.016 : 0.004], cell ? (bad ? {c: 0x3a5a78, r: 0.6} : P.blue) : P.graph, 0.006);
      if (cell) {
        for (const s of [-1, 1]) k.z([[0, 0], [0.01, 0], [0.01, 0.012], [0, 0.012]], s > 0 ? P.red : P.dark, 0.014, [s * 0.034, 0.066]);
        if (bad) { blot(0.05, {c: 0x48505a, r: 0.55, m: 0.2}, [0, -0.012, 0.014], 0.02); blot(0.017, DARK, [0.012, -0.02, 0.031], 0.004); } else k.mark(print('ЯЧЕЙКА', {w: 256, h: 64, bg: '#e6eaed', fg: '#1b2024', size: 48}), 0.09, 0.0225, [0, 0.01, 0.0166]);
      } else {
        for (let i = 0; i < 7; i++) k.box([-0.054, -0.076 + i * 0.0165, 0.003], [0.054, -0.0705 + i * 0.0165, 0.019], P.steel, 0.001);
        for (const x of [-0.034, 0, 0.034]) k.box([x - 0.009, 0.05, 0.003], [x + 0.009, 0.083, 0.011], P.copper, 0.002);
        if (bad) { blot(0.034, DARK, [0.012, -0.02, 0.0185], 0.004); k.box([-0.012, 0.038, 0.004], [0.02, 0.066, 0.0125], SOOT, 0.003); }
      }
      grip(cell ? -0.066 : 0.03);
      break;
    }
    case 'filter': {
      const prof = [];
      for (let i = 0; i <= 16; i++) prof.push([i % 2 ? 0.034 : 0.027, -0.045 + i * 0.0056]);
      k.add(lathe(prof, 26), bad ? MUD : PAPER);
      for (const y of [-0.056, 0.0445]) k.add(cyl(0.038, 0.012, 0.002, 26), P.orange, {p: [0, y, 0]});
      if (bad) for (const [x, y] of [[0.01, 0.01], [-0.012, -0.02], [0.004, -0.03]]) k.add(new THREE.SphereGeometry(0.012, 10, 8), SOOT, {p: [x, y, 0.026], s: [1, 0.8, 0.5]});
      break;
    }
    case 'sensor': {
      k.box([-0.062, -0.088, -0.026], [0.062, 0.088, -0.008], P.graph, 0.004);
      k.z([[0, 0], [0.024, 0], [0.026, 0.002], [0.026, 0.018], [0.018, 0.022], [0.018, 0.04], [0.01, 0.046], [0, 0.046]], bad ? SOOT : P.brass, -0.01);
      k.box([-0.05, -0.07, -0.009], [0.05, -0.046, -0.001], bad ? DARK : P.pcb, 0.002);
      break;
    }
    default: {
      k.box([-0.062, -0.088, -0.02], [0.062, 0.088, -0.012], P.pcb, 0.002);
      for (const [x, y, w, h] of [[-0.022, 0.034, 0.03, 0.03], [0.03, 0.044, 0.018, 0.026], [0.024, -0.018, 0.034, 0.02], [-0.03, -0.05, 0.02, 0.02]]) k.box([x - w / 2, y - h / 2, -0.012], [x + w / 2, y + h / 2, -0.004], P.dark, 0.0015);
      for (let i = 0; i < 6; i++) k.box([-0.05 + i * 0.018, -0.086, -0.0125], [-0.04 + i * 0.018, -0.07, -0.0108], P.brass, 0.0003);
      for (const [x, y] of [[-0.044, 0.004], [0.046, 0.012]]) k.z([[0, 0], [0.007, 0], [0.007, 0.014], [0, 0.014]], P.steel, -0.012, [x, y]);
      if (bad) { blot(0.038, DARK, [-0.014, 0.022, -0.0115]); k.box([-0.034, 0.024, -0.009], [-0.012, 0.044, -0.001], SOOT, 0.003); }
      grip(-0.03);
    }
  }
  return k.merge();
}
