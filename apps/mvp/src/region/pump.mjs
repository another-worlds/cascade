// The main pump of «Ледник» (GAMEPLAY.md, the story «Сухой кран»): the desk
// with five live gauges, the mains switch and the start lever, the inlet
// wheel and the red bypass, three hatches with captive bolts, lids on hinges
// and a node behind each. Everything shown is the core's word
// (`region_state().shift.pump`); every touch is an act at the control's own
// point (`shift_pump {do}`), within an arm (BODY-2), read on the machine
// itself (BODY-3). The casing is drawn with the place (region/look.mjs).
import * as THREE from 'three';
import {sub, dist} from '../game/math.mjs';
import {FONT} from '../places.mjs';
import {P, Shape, Plates, sheet, facing, ease, clamp, num, material, floorLine} from './machine.mjs';
import {copyOf, quat} from './carry.mjs';
import {pumpBody, WAY} from './pump-body.mjs';

const D = 0.46; // how far a hatch's chamber stands out of the casing
const SEAT = 0.2; // the node's middle inside it
const LID = [0.92, 0.82, 0.05];
const OPEN = -1.95;
const BOLT = [0.385, 0.335];
const Z = new THREE.Euler();

/** The three nodes, sound and broken: a thing to carry and to look at. */
export function pumpNode(kind, bad) {
  const s = new Shape();
  // The mark that meets the seat's own, on every node at the same place.
  const mark = (y, z = 0.06) => s.cyl('lit', P.yellow, [0, y, z], 0.018, 0.012, 'z', {seg: 3});
  if (kind === 'filter') {
    s.cyl('paint', P.blue, [0, 0.25, 0], 0.215, 0.07).cyl('paint', P.blue, [0, -0.25, 0], 0.215, 0.07);
    s.cyl('soft', 0xb9c3c9, [0, 0, 0], 0.15, 0.44);
    for (let i = 0; i < 40; i++) {
      const a = (i / 40) * Math.PI * 2;
      s.box('soft', bad ? 0xaebcc4 : 0xf2f5f6, [Math.sin(a) * 0.17, 0, Math.cos(a) * 0.17], [0.007, 0.43, 0.055], 0, new THREE.Euler(0, a, 0));
    }
    for (const y of [-0.09, 0.09]) s.ring('metal', P.steel, [0, y, 0], 0.2, 0.005, 'y');
    s.box('paint', P.orange, [0, 0.02, 0.25], [0.2, 0.034, 0.03], 0.012);
    for (const x of [-0.085, 0.085]) s.box('paint', P.orange, [x, 0.02, 0.222], [0.03, 0.034, 0.06], 0.01);
    s.cyl('metal', P.steel, [0.13, 0.25, 0.185], 0.018, 0.05, 'z');
    s.cyl('lit', bad ? 0xff3b2c : 0x46d977, [0.13, 0.25, bad ? 0.232 : 0.212], 0.015, bad ? 0.04 : 0.01, 'z');
    if (bad) {
      // The crust: pale ice grown over the pleats, thicker below.
      for (let i = 0; i < 74; i++) {
        const r1 = hash(i, 1), r2 = hash(i, 2), r3 = hash(i, 3);
        const a = (r1 - 0.5) * 3.6, y = -0.2 + r2 * 0.36 * (0.6 + 0.4 * r3), k = 0.02 + r3 * 0.034;
        s.put(i % 3 ? 'soft' : 'metal', [0xe9f6fb, 0xcfe7f0, 0xf7fcff][i % 3], new THREE.IcosahedronGeometry(k, 0), [Math.sin(a) * 0.197, y, Math.cos(a) * 0.197], new THREE.Euler(r1 * 6, r2 * 6, r3 * 6), [1, 0.8, 0.7]);
      }
    }
    mark(0.25, 0.217);
  } else if (kind === 'valve') {
    s.ring('paint', P.slate, [0, -0.02, 0], 0.235, 0.05, 'z', {seg: 44, tube: 14});
    s.ring('metal', P.steel, [0, -0.02, 0.045], 0.2, 0.012, 'z', {seg: 44});
    for (let i = 0; i < 8; i++) { const a = (i + 0.5) / 8 * Math.PI * 2; s.bolt([Math.sin(a) * 0.245, -0.02 + Math.cos(a) * 0.245, 0.046], 0.013); }
    // The flap: edge on when open, almost across when it is stuck.
    s.put('metal', P.brass, new THREE.CylinderGeometry(0.182, 0.182, 0.02, 40), [0, -0.02, 0], new THREE.Euler(Math.PI / 2, 0, bad ? 0.42 : 1.5, 'YXZ'));
    s.at([0, -0.02, 0], new THREE.Euler(0, bad ? 0.36 : 1.45, 0));
    s.cyl('metal', bad ? 0xa8875a : P.brass, [0, 0, 0], 0.184, 0.018, 'z', {seg: 44}); s.cyl('metal', P.iron, [0, 0, 0.012], 0.03, 0.02, 'z');
    s.at();
    s.cyl('metal', P.steel, [0, -0.02, 0], 0.013, 0.44);
    // The stem to the drive on top: bent on the broken one.
    s.at([0, 0.2, 0], bad ? new THREE.Euler(0, 0, -0.3) : Z);
    s.cyl('metal', P.steel, [0, 0.03, 0], 0.017, 0.1);
    s.cyl('paint', P.slate, [0, 0.05, 0], 0.045, 0.07).box('paint', P.slate, [0, 0.062, 0], [0.17, 0.022, 0.11], 0.006);
    s.box('paint', P.orange, [0, 0.13, 0], [0.25, 0.12, 0.17], 0.02);
    s.box('paint', P.dark, [0, 0.13, 0.088], [0.15, 0.072, 0.012], 0.006);
    s.box('lit', bad ? 0xff5a44 : 0x46d977, [bad ? -0.05 : 0.05, 0.13, 0.096], [0.01, 0.056, 0.004], 0);
    for (const x of [-0.1, 0.1]) for (const y of [0.088, 0.172]) s.bolt([x, y, 0.086], 0.007);
    if (bad) s.box('soft', P.black, [0.085, 0.186, 0.02], [0.07, 0.008, 0.1], 0.003);
    s.at();
    mark(bad ? 0.215 : 0.215, 0.052);
  } else {
    const gap = bad ? 0.034 : 0;
    // The driven half on the left, the driving half on the right.
    for (const [x, k, dy, tilt] of [[-0.12 - gap, -1, 0, 0], [0.12 + gap, 1, bad ? -0.022 : 0, bad ? 0.07 : 0]]) {
      s.at([x, dy, 0], new THREE.Euler(0, 0, tilt));
      s.cyl('metal', P.iron, [0, 0, 0], 0.195, 0.1, 'x', {seg: 40, ch: 0.014});
      s.cyl('metal', P.steel, [k * 0.09, 0, 0], 0.11, 0.09, 'x', {seg: 32});
      for (let i = 0; i < 6; i++) { const a = (i + (bad && k > 0 ? 0.42 : 0)) / 6 * Math.PI * 2; s.box('metal', P.steel, [-k * 0.064, Math.cos(a) * 0.14, Math.sin(a) * 0.14], [0.05, 0.05, 0.05], 0.008, new THREE.Euler(a, 0, 0)); }
      for (let i = 0; i < 6; i++) { const a = (i + 0.5) / 6 * Math.PI * 2; s.bolt([k * 0.05, Math.cos(a) * 0.155, Math.sin(a) * 0.155], 0.012, 'x'); }
    }
    s.at();
    for (let i = 0; i < 12; i++) {
      if (bad && [1, 2, 3, 6, 9, 10].includes(i)) continue;
      const a = (i + 0.5) / 12 * Math.PI * 2, d = bad ? (i % 2 ? 0.016 : -0.018) : 0;
      s.box('soft', P.orange, [d, Math.cos(a) * 0.15, Math.sin(a) * 0.15], [0.07, 0.062, 0.05], 0.012, new THREE.Euler(a + (bad ? i * 0.31 : 0), 0, bad ? 0.5 : 0));
    }
    s.ring('soft', P.orange, [0, 0, 0], 0.09, 0.03, 'x', {seg: 24, arc: bad ? Math.PI * 1.25 : Math.PI * 2});
    if (bad) {
      // What came off lies below, and the torn ends stick out.
      for (let i = 0; i < 7; i++) s.box('soft', [P.orange, 0xc95f1e][i % 2], [-0.14 + i * 0.046, -0.258 + (i % 2) * 0.012, 0.05 - (i % 3) * 0.05], [0.05, 0.026, 0.036], 0.008, new THREE.Euler(i, i * 2, i * 3));
      for (let i = 0; i < 4; i++) s.cyl('soft', P.black, [-0.02 + i * 0.012, 0.15 - i * 0.07, 0.16], 0.004, 0.09, new THREE.Euler(1.1 + i * 0.4, 0, 0.9 - i * 0.5), {seg: 6});
    }
    mark(0.225, 0.02);
    s.box('paint', P.yellow, [0, 0.204, 0], [0.018, 0.012, 0.09], 0.003);
  }
  return s.build(`pump-node:${kind}${bad ? ':bad' : ''}`);
}
const hash = (a, b) => { const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return x - Math.floor(x); };

/** A node outside the machine: how small on the palm, how high its middle is over its foot. */
const OUT = {filter: {small: 0.42, mid: 0.287, size: [0.46, 0.57, 0.5]}, valve: {small: 0.38, mid: 0.3, size: [0.52, 0.68, 0.24]}, coupling: {small: 0.44, mid: 0.272, size: [0.5, 0.48, 0.42]}};

export function createPump(R, carry) {
  const {g, view} = R;
  const def = R.data.shift?.pump;
  const built = def && view.built[def.place];
  if (!built) return null;
  const root = built.group.getObjectByName('detail') ?? built.group;
  const group = new THREE.Group();
  group.name = 'pump';
  root.add(group);
  const F = () => R.frameOf(def.place);
  const C = def.controls;
  const hatches = def.nodes.map((n) => R.spot(def.place, n.hatch).spot);

  // ------------------------------------------------------------ the bodies
  const s = new Shape();
  const plates = new Plates(2048, 1536);

  // The desk: a casing on a plinth, the sloped console, the board with dials.
  const DX = -32.2, slope = 0.5, CY = 1.205, BY = 1.7, BH = 0.7, DY = 0.094;
  s.box('paint', P.slate, [DX, 0.05, -16.05], [2.0, 0.1, 0.62], 0.01);
  s.box('paint', P.light, [DX, 0.57, -16.06], [2.08, 0.99, 0.74], 0.03);
  for (const x of [-0.69, 0, 0.69]) { s.box('paint', 0xc3cad1, [DX + x, 0.52, -15.687], [0.64, 0.72, 0.016], 0.008); s.box('metal', P.iron, [DX + x + 0.24, 0.72, -15.674], [0.09, 0.022, 0.016], 0.006); }
  s.box('paint', P.orange, [DX, 0.985, -15.684], [2.09, 0.026, 0.02], 0.006);
  s.at([DX, CY - 0.015, -15.925], new THREE.Euler(-Math.PI / 2 + slope, 0, 0));
  s.box('paint', P.dark, [0, 0, -0.03], [2.08, 0.5, 0.07], 0.02);
  s.box('paint', P.slate, [-0.03, 0.002, 0.004], [1.2, 0.41, 0.012], 0.01);
  for (const x of [-1.0, 1.0]) for (const y of [-0.21, 0.21]) s.bolt([x, y, 0.006], 0.009);
  s.at();
  const tilt = -0.17;
  s.at([DX, BY, -16.27], new THREE.Euler(tilt, 0, 0));
  s.box('paint', P.light, [0, 0, -0.07], [2.12, BH + 0.1, 0.16], 0.035);
  s.box('paint', P.dark, [0, 0, 0.004], [2.04, BH + 0.03, 0.02], 0.012);
  for (let i = 0; i < 5; i++) {
    const x = (i - 2) * 0.4;
    s.ring('metal', P.steel, [x, DY, 0.018], 0.165, 0.012, 'z', {seg: 48});
    s.cyl('metal', P.iron, [x, DY, 0.026], 0.016, 0.018, 'z', {seg: 18});
  }
  for (const x of [-1.03, 1.03]) for (const y of [-0.36, 0, 0.36]) s.bolt([x, y, 0.012], 0.011);
  s.at();
  // Legs of the board and the cables to the machine.
  for (const x of [-0.9, 0.9]) s.box('paint', P.slate, [DX + x, 1.2, -16.36], [0.1, 0.34, 0.08], 0.012);
  s.pipe('soft', P.rubber, [[DX - 0.6, 0.3, -16.4], [DX - 0.6, 0.12, -16.7], [DX - 0.6, 0.12, -17.2]], 0.035);
  s.pipe('soft', P.rubber, [[DX - 0.45, 0.3, -16.4], [DX - 0.45, 0.1, -16.7], [DX - 0.45, 0.1, -17.2]], 0.024);

  // The mains switch and the lever stand on plates of the console.
  s.at([C.main[0], CY, -15.93], new THREE.Euler(-Math.PI / 2 + slope, 0, 0));
  s.box('paint', P.yellow, [0, 0, 0.012], [0.27, 0.42, 0.02], 0.014);
  s.cyl('paint', P.dark, [0, 0.045, 0.035], 0.085, 0.05, 'z', {seg: 36});
  s.at([C.lever[0], CY, -15.93], new THREE.Euler(-Math.PI / 2 + slope, 0, 0));
  s.box('paint', P.grey, [0, 0, 0.012], [0.3, 0.42, 0.02], 0.014);
  s.box('paint', P.black, [0, 0.045, 0.02], [0.05, 0.26, 0.012], 0.006);
  s.at();
  plates.add('ПИТАНИЕ', [C.main[0], CY - 0.0655, -15.7865], new THREE.Euler(-Math.PI / 2 + slope, 0, 0), 0.25, 0.055, {bg: '#15191d', fg: '#f2c230', size: 0.72});
  plates.add('ПУСК', [C.lever[0], CY - 0.0655, -15.7865], new THREE.Euler(-Math.PI / 2 + slope, 0, 0), 0.25, 0.055, {bg: '#15191d', fg: '#eef3f6', size: 0.72});

  // The inlet: a riser out of the plinth into the casing, its valve, the wheel.
  const flange = (x, y, z, axis, r = 0.15) => { s.cyl('metal', P.iron, [x, y, z], r, 0.035, axis, {seg: 32}); for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2, c = Math.cos(a) * r * 0.78, e = Math.sin(a) * r * 0.78; s.bolt(axis === 'y' ? [x + c, y + 0.018, z + e] : [x + c, y + e, z + 0.018], 0.012, axis); } };
  const inlet = (x, color, topY, out = []) => {
    s.pipe('paint', color, [[x, 0.38, -17.62], [x, topY, -17.62], ...out], 0.085, {bend: 0.16});
    flange(x, 0.44, -17.62, 'y'); flange(x, topY - 0.32, -17.62, 'y');
    s.cyl('paint', color, [x, 1.3, -17.62], 0.15, 0.3, 'y', {seg: 32, ch: 0.05});
    s.cyl('metal', P.iron, [x, 1.3, -17.45], 0.085, 0.12, 'z', {seg: 24});
    s.cyl('metal', P.steel, [x, 1.3, -17.34], 0.02, 0.2, 'z', {seg: 16});
    flange(x, 1.12, -17.62, 'y'); flange(x, 1.48, -17.62, 'y');
  };
  inlet(C.wheel[0], P.blue, 2.7);
  inlet(C.bypass[0], P.red, 2.2, [[-42.0, 2.2, -17.62], [-42.0, 2.2, -18.06]]);
  flange(-42.0, 2.2, -17.965, 'z');
  // The red line of the bypass runs along the plinth to the outlet.
  s.pipe('paint', P.red, [[C.bypass[0], 0.72, -17.62], [C.bypass[0] + 0.5, 0.72, -17.62], [-36.2, 0.72, -17.62], [-36.2, 0.72, -18.1]], 0.05, {bend: 0.1});
  for (const x of [-41.9, -39.2, -36.7]) { s.box('paint', P.slate, [x, 0.6, -17.62], [0.05, 0.3, 0.12], 0.008); s.ring('metal', P.steel, [x, 0.72, -17.62], 0.055, 0.008, 'x', {seg: 20}); }
  plates.add('ВЕНТИЛЬ ПОДАЧИ', [C.wheel[0], 1.79, -17.5], Z, 0.62, 0.11, {bg: '#2f6f9f', fg: '#ffffff', size: 0.56});
  plates.add('АВАРИЙНЫЙ ОБВОД', [C.bypass[0], 1.79, -17.5], Z, 0.62, 0.11, {bg: '#c93a2c', fg: '#ffffff', size: 0.54});
  plates.add('держать 20 с · даёт 40 %', [C.bypass[0], 1.67, -17.5], Z, 0.62, 0.085, {bg: '#e9edf0', size: 0.62});
  for (const x of [C.wheel[0], C.bypass[0]]) s.box('paint', P.slate, [x, 1.73, -17.515], [0.68, 0.27, 0.014], 0.01);

  // The sight glass of the machine's own tank.
  const SG = C.sight ?? [-34.3, 1.9, -17.35];
  s.box('paint', P.light, [SG[0], SG[1], SG[2] - 0.2], [0.34, 2.3, 0.12], 0.03);
  s.cyl('metal', P.steel, [SG[0], SG[1] - 1.02, SG[2]], 0.095, 0.1).cyl('metal', P.steel, [SG[0], SG[1] + 1.02, SG[2]], 0.095, 0.1);
  for (const y of [-0.85, 0.85]) s.box('metal', P.iron, [SG[0], SG[1] + y * 1.2, SG[2] - 0.1], [0.06, 0.05, 0.16], 0.008);
  for (let i = 0; i <= 10; i++) s.box('paint', i % 5 ? P.slate : P.orange, [SG[0] + 0.13, SG[1] - 0.95 + i * 0.19, SG[2] - 0.135], [i % 5 ? 0.04 : 0.07, 0.008, 0.012], 0);
  plates.add('БАК', [SG[0], SG[1] + 1.24, SG[2] - 0.13], Z, 0.3, 0.1, {bg: '#15191d', fg: '#4fd6ff', size: 0.72});

  // The window of the rotor in the motor's casing, over the desk.
  const RW = [-32.1, 3.1, -18.86];
  s.ring('metal', P.steel, RW, 0.36, 0.035, 'z', {seg: 56, tube: 14});
  s.cyl('paint', P.black, [RW[0], RW[1], RW[2] - 0.02], 0.35, 0.04, 'z', {seg: 48});
  for (let i = 0; i < 8; i++) { const a = (i + 0.5) / 8 * Math.PI * 2; s.bolt([RW[0] + Math.cos(a) * 0.36, RW[1] + Math.sin(a) * 0.36, RW[2] + 0.036], 0.014); }
  s.box('paint', P.slate, [RW[0], RW[1] + 0.5, RW[2] - 0.03], [0.48, 0.16, 0.03], 0.008);
  plates.add('РОТОР', [RW[0], RW[1] + 0.5, RW[2] - 0.0135], Z, 0.42, 0.11, {bg: '#e9edf0', size: 0.66});

  // The hatches: a chamber out of the casing, the seat, lamps, the tester's box.
  hatches.forEach((h, i) => {
    const rot = facing(h.normal), n = def.nodes[i];
    s.at(h.pos, rot);
    const [w, hh] = [1.12, 1.02];
    s.box('paint', P.light, [0, hh / 2 - 0.055, D / 2], [w, 0.11, D], 0.03).box('paint', P.light, [0, -hh / 2 + 0.055, D / 2], [w, 0.11, D], 0.03);
    s.box('paint', P.light, [-w / 2 + 0.06, 0, D / 2], [0.12, hh - 0.1, D], 0.03).box('paint', P.light, [w / 2 - 0.06, 0, D / 2], [0.12, hh - 0.1, D], 0.03);
    s.box('soft', P.rubber, [0, 0.415, D - 0.004], [0.9, 0.022, 0.02], 0.006).box('soft', P.rubber, [0, -0.415, D - 0.004], [0.9, 0.022, 0.02], 0.006);
    s.box('soft', P.rubber, [-0.455, 0, D - 0.004], [0.022, 0.84, 0.02], 0.006).box('soft', P.rubber, [0.455, 0, D - 0.004], [0.022, 0.84, 0.02], 0.006);
    s.box('paint', P.dark, [0, 0, 0.018], [0.92, 0.82, 0.03], 0.004);
    s.ring('metal', P.steel, [0, 0, 0.04], 0.33, 0.02, 'z', {seg: 48});
    for (let k = 0; k < 6; k++) { const a = (k + 0.5) / 6 * Math.PI * 2; s.bolt([Math.sin(a) * 0.33, Math.cos(a) * 0.33, 0.056], 0.012); }
    s.cyl('metal', P.iron, [0, 0, 0.055], 0.09, 0.05, 'z', {seg: 28});
    // The light inside, and the seat's own mark.
    s.box('lit', 0xf4fbff, [0, 0.385, D - 0.1], [0.62, 0.016, 0.03], 0.004);
    s.box('lit', 0xcfe3ec, [0, -0.392, D - 0.12], [0.5, 0.008, 0.02], 0.003);
    for (const x of [-1, 1]) for (const y of [-1, 1]) s.bolt([x * 0.515, y * 0.455, D + 0.002], 0.012);
    s.box('paint', P.orange, [0, -0.525, D * 0.5], [w * 0.98, 0.02, D * 0.96], 0.006);
    // Hinges.
    for (const y of [-0.17, 0.17]) s.cyl('metal', P.iron, [-0.475, y, D + 0.03], 0.022, 0.14, 'y', {seg: 18});
    // The head plate with two lamps, the box with the tester's socket.
    s.box('paint', P.slate, [0, 0.63, D - 0.06], [w, 0.2, 0.05], 0.014);
    s.box('paint', P.slate, [0.78, 0.02, D - 0.12], [0.44, 0.62, 0.12], 0.024);
    s.box('paint', P.dark, [0.78, 0.13, D - 0.055], [0.38, 0.27, 0.014], 0.008);
    s.cyl('metal', P.steel, [0.78, -0.17, D - 0.055], 0.055, 0.024, 'z', {seg: 32});
    s.cyl('soft', P.black, [0.78, -0.17, D - 0.043], 0.034, 0.014, 'z', {seg: 24});
    s.cyl('metal', P.brass, [0.78, -0.17, D - 0.036], 0.009, 0.014, 'z', {seg: 12});
    s.pipe('soft', P.rubber, [[0.78, -0.29, D - 0.12], [0.78, -0.42, D - 0.12], [0.56, -0.42, D - 0.16]], 0.016, {bend: 0.05});
    const put = (x, y, z) => { const v = new THREE.Vector3(x, y, z).applyEuler(rot); return [h.pos[0] + v.x, h.pos[1] + v.y, h.pos[2] + v.z]; };
    plates.add(`${i + 1} · ${n.title.toUpperCase()}`, put(-0.17, 0.63, D - 0.03), rot, 0.7, 0.15, {bg: '#e9edf0', size: 0.72});
    plates.add('ток', put(0.33, 0.585, D - 0.03), rot, 0.14, 0.06, {bg: null, fg: '#eef3f6', size: 0.85});
    plates.add('бар', put(0.475, 0.585, D - 0.03), rot, 0.14, 0.06, {bg: null, fg: '#eef3f6', size: 0.85});
    plates.add('ТЕСТЕР', put(0.78, -0.255, D - 0.055), rot, 0.3, 0.06, {bg: null, fg: '#eef3f6', size: 0.8});
    // On the lid's inner side of the frame: what holds it.
  });
  s.at();

  // The shelf's front edge names what lies on it.
  def.shelf_at.forEach((p, i) => {
    const name = ['КАССЕТА ФИЛЬТРА', 'КЛАПАН', 'МУФТА', 'КЛЮЧ', 'ТЕСТЕР'][i];
    plates.add(name, [-50.383, 0.965, p[2]], new THREE.Euler(0, Math.PI / 2, 0), i < 3 ? 0.52 : 0.38, 0.085, {bg: i < 3 ? '#e8752a' : '#e9edf0', fg: i < 3 ? '#ffffff' : '#15191d', size: 0.66});
  });
  // The way in: a blue line from the filling bay through the office to the desk.
  const way = floorLine('pump-way', WAY.line, {color: 0x46a8e8}), wayWords = new Plates(1024, 256);
  for (const [text, x, z, yaw, y] of WAY.words) wayWords.add(text, [x, y, z], new THREE.Euler(-Math.PI / 2, 0, yaw), 2.0, 0.4, {bg: null, fg: '#7cc7f5', pxm: 200, size: 0.86});
  group.add(s.build('pump-body'), plates.build('pump-plates'), way.mesh, wayWords.build('pump-way-words'));
  const dress = pumpBody(group, [hatches[0].pos[0], hatches[1].pos[0], C.wheel[0], SG[0], RW]);

  // ---------------------------------------------------- the board and screen
  const board = sheet('pump-board', 2.0, BH, 2048, {lit: false});
  board.mesh.position.set(DX, BY, -16.27); board.mesh.rotation.x = tilt; board.mesh.translateZ(0.0155);
  const digits = sheet('pump-digits', 1.96, 0.075, 1568, {transparent: true});
  digits.mesh.position.set(DX, BY, -16.27); digits.mesh.rotation.x = tilt; digits.mesh.translateZ(0.019); digits.mesh.translateY(-0.292);
  const screen = sheet('pump-screen', 1.16, 0.385, 1160);
  screen.mesh.position.set(DX - 0.03, CY - 0.013, -15.922); screen.mesh.rotation.x = -Math.PI / 2 + slope; screen.mesh.translateZ(0.0115);
  const meters = sheet('pump-readings', 0.36, 0.25 * 3, 540);
  // Three cells of one canvas on the three boxes.
  const cells = hatches.map((h, i) => {
    const geo = new THREE.PlaneGeometry(0.36, 0.25);
    const uv = geo.attributes.uv;
    for (let k = 0; k < uv.count; k++) uv.setY(k, (2 - i + uv.getY(k)) / 3);
    const m = new THREE.Mesh(geo, meters.mesh.material);
    const rot = facing(h.normal), v = new THREE.Vector3(0.78, 0.13, D - 0.0465).applyEuler(rot);
    m.rotation.copy(rot); m.position.set(h.pos[0] + v.x, h.pos[1] + v.y, h.pos[2] + v.z);
    m.name = 'pump-reading';
    return m;
  });
  group.add(board.mesh, digits.mesh, screen.mesh, ...cells);

  // Needles: five now, five of the last run (the drag hands).
  const needleGeo = new Shape().box('paint', 0xffffff, [0, 0.052, 0], [0.011, 0.176, 0.005], 0.002).box('paint', 0xffffff, [0, -0.045, 0], [0.02, 0.03, 0.005], 0.002);
  const needleMesh = (name, color, z) => {
    const geo = needleGeo.build('x').children[0].geometry;
    const m = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({color, toneMapped: false}), 5);
    m.name = name; m.frustumCulled = false;
    m.position.set(DX, BY, -16.27); m.rotation.x = tilt; m.translateZ(z);
    group.add(m);
    return m;
  };
  const drag = needleMesh('pump-drag', 0x4fa8d8, 0.024), needles = needleMesh('pump-needles', 0xff5a2a, 0.031);

  // The handles.
  const handle = new Shape().box('paint', P.red, [0, 0, 0.05], [0.055, 0.26, 0.05], 0.018).box('paint', P.white, [0, 0.1, 0.0765], [0.014, 0.05, 0.003], 0.001).cyl('metal', P.steel, [0, 0, 0.03], 0.034, 0.06, 'z').build('pump-main');
  handle.position.set(C.main[0], CY, -15.93); handle.rotation.set(-Math.PI / 2 + slope, 0, 0); handle.translateY(0.045); handle.translateZ(0.03);
  const arm = new Shape().cyl('metal', P.steel, [0, 0.13, 0], 0.015, 0.26).cyl('paint', P.orange, [0, 0.27, 0], 0.036, 0.09, 'y', {ch: 0.024}).cyl('metal', P.iron, [0, 0, 0], 0.03, 0.08, 'x').build('pump-lever');
  const armAt = new THREE.Group();
  armAt.position.set(C.lever[0], CY, -15.93); armAt.rotation.set(-Math.PI / 2 + slope, 0, 0); armAt.translateY(0.045); armAt.translateZ(0.02);
  const armTurn = new THREE.Group(); armTurn.add(arm); arm.rotation.x = Math.PI / 2; armAt.add(armTurn);
  const wheelShape = (color) => {
    const w = new Shape().ring('paint', color, [0, 0, 0], 0.215, 0.021, 'z', {seg: 56, tube: 14}).cyl('metal', P.steel, [0, 0, 0], 0.045, 0.06, 'z');
    for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; w.cyl('paint', color, [Math.sin(a) * 0.115, Math.cos(a) * 0.115, 0], 0.013, 0.17, new THREE.Euler(0, 0, -a), {seg: 12}); }
    w.cyl('paint', P.white, [0, 0.215, 0], 0.026, 0.05, 'x', {seg: 16, ch: 0.01});
    return w;
  };
  const wheelIn = wheelShape(P.blue).build('pump-wheel'), wheelBy = wheelShape(P.red).build('pump-bypass');
  wheelIn.position.set(...C.wheel); wheelBy.position.set(...C.bypass);
  group.add(handle, armAt, wheelIn, wheelBy);

  // The rotor in its window.
  const rotor = new Shape().cyl('metal', P.iron, [0, 0, 0], 0.3, 0.02, 'z', {seg: 48}).cyl('paint', P.orange, [0, 0, 0.02], 0.06, 0.05, 'z');
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; rotor.box('paint', i % 2 ? P.white : P.dark, [Math.sin(a) * 0.17, Math.cos(a) * 0.17, 0.02], [0.07, 0.2, 0.014], 0.006, new THREE.Euler(0, 0.35, -a)); }
  const rotorMesh = rotor.build('pump-rotor'); rotorMesh.position.set(RW[0], RW[1], RW[2] + 0.006);
  group.add(rotorMesh);

  // Water in the sight glass.
  const waterMat = new THREE.MeshStandardMaterial({color: 0x2aa6e0, emissive: 0x1a7fb8, emissiveIntensity: 0.55, roughness: 0.2, transparent: true, opacity: 0.92});
  const waterMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.062, 1, 24).translate(0, 0.5, 0), waterMat);
  waterMesh.position.set(SG[0], SG[1] - 0.96, SG[2]);
  const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.072, 1.94, 28, 1, true), new THREE.MeshStandardMaterial({color: 0xdff2fb, transparent: true, opacity: 0.22, roughness: 0.08, metalness: 0, side: THREE.DoubleSide, depthWrite: false}));
  tube.position.set(...SG); tube.renderOrder = 3;
  group.add(waterMesh, tube);

  // Lids, their bolts, the nodes behind them.
  const lids = hatches.map((h, i) => {
    const pivot = new THREE.Group(), turn = new THREE.Group();
    const rot = facing(h.normal);
    pivot.position.set(...h.pos); pivot.rotation.copy(rot);
    turn.position.set(-0.475, 0, D + 0.03); pivot.add(turn);
    const L = new Shape().at([0.475, 0, 0]);
    L.box('paint', P.white, [0, 0, 0], LID, 0.022).box('paint', 0xd3dae0, [0, 0, 0.022], [0.6, 0.5, 0.014], 0.01);
    L.box('paint', 0xb7c0c8, [0, 0, -0.028], [0.78, 0.68, 0.012], 0.01);
    for (const [x, y] of corners()) L.cyl('metal', P.iron, [x, y, 0.026], 0.036, 0.008, 'z', {seg: 24});
    L.box('paint', P.orange, [0.27, 0, 0.05], [0.03, 0.2, 0.03], 0.01).box('paint', P.orange, [0.27, 0.085, 0.036], [0.03, 0.03, 0.04], 0.006).box('paint', P.orange, [0.27, -0.085, 0.036], [0.03, 0.03, 0.04], 0.006);
    for (const y of [-0.17, 0.17]) L.box('metal', P.iron, [-0.42, y, 0.024], [0.13, 0.1, 0.014], 0.006);
    const pl = new Plates(1024, 768);
    const back = new THREE.Euler(0, Math.PI, 0);
    pl.cell([0.475, 0, -0.0345], back, 0.74, 0.6, 1000, (gg, W) => {
      gg.fillStyle = '#e9edf0'; gg.beginPath(); gg.roundRect(2, 2, W - 4, 596, 26); gg.fill();
      gg.fillStyle = '#e8752a'; gg.fillRect(2, 92, W - 4, 8);
      gg.fillStyle = '#15191d'; gg.textAlign = 'left'; gg.textBaseline = 'middle'; gg.font = `700 54px ${FONT}`; gg.fillText('ЗАМЕНА УЗЛА', 40, 50);
      ['1  снять старый', '2  взять с полки такой же', '3  метка к метке', '4  вставить до щелчка', '5  закрыть крышку'].forEach((t, k) => { gg.font = `600 48px ${FONT}`; gg.fillText(t, 40, 158 + k * 92); });
    });
    pl.add(def.nodes[i].title.toUpperCase(), [0.475 - 0.06, 0.1, 0.0302], Z, 0.42, 0.12, {bg: null, fg: '#15191d', size: 0.86, pxm: 700});
    pl.add('сними питание и давление', [0.475 - 0.04, -0.03, 0.0302], Z, 0.5, 0.062, {bg: null, fg: '#a5341f', size: 0.82, pxm: 900});
    turn.add(L.build('pump-lid'), pl.build('pump-lid-text'));
    group.add(pivot);
    return {pivot, turn, angle: 0, v: 0, rot, pos: h.pos};
  });
  const boltGeo = new Shape().cyl('metal', P.steel, [0, 0, 0.012], 0.023, 0.026, 'z', {seg: 6, ch: 0.003}).cyl('metal', P.iron, [0, 0, 0], 0.031, 0.008, 'z', {seg: 24});
  const bolts = new THREE.InstancedMesh(boltGeo.build('b').children[0].geometry, material('metal'), 12);
  bolts.name = 'pump-bolts'; bolts.frustumCulled = false;
  group.add(bolts);
  const nodes = def.nodes.map((n, i) => {
    const good = pumpNode(n.id, false), bad = pumpNode(n.id, true);
    good.visible = bad.visible = false;
    group.add(good, bad);
    return {good, bad, i};
  });
  carry.body((m) => { const i = def.nodes.findIndex((n) => n.id === m.pump); return i < 0 ? null : {inner: copyOf(m.bad ? nodes[i].bad : nodes[i].good), ...OUT[m.pump]}; });
  /** Where a node stands `z` out of its hatch, turned by `roll`: its foot and its turn (system). */
  function seatOf(i, z = SEAT, roll = 0) {
    const c = local(i, 0, 0, z), v = new THREE.Vector3(0, -OUT[def.nodes[i].id].mid, 0).applyAxisAngle(AZ, roll).applyEuler(lids[i].rot);
    return {p: F().toSys([c[0] + v.x, c[1] + v.y, c[2] + v.z]), q: quat(F().q).multiply(new THREE.Quaternion().setFromEuler(lids[i].rot)).multiply(new THREE.Quaternion().setFromAxisAngle(AZ, roll))};
  }
  // Lamps: at every hatch voltage and pressure, and the light of the marks.
  const lampMesh = new THREE.InstancedMesh(new RoundLamp(), new THREE.MeshBasicMaterial({toneMapped: false}), 9);
  lampMesh.name = 'pump-lamps'; lampMesh.frustumCulled = false;
  group.add(lampMesh);
  {
    const m = new THREE.Matrix4(), q = new THREE.Quaternion();
    hatches.forEach((h, i) => {
      const rot = facing(h.normal); q.setFromEuler(rot);
      [[0.33, 0.662, D - 0.03, 1], [0.475, 0.662, D - 0.03, 1], [0, 0.43, D - 0.03, 0.62]].forEach(([x, y, z, k], j) => {
        const v = new THREE.Vector3(x, y, z).applyEuler(rot);
        lampMesh.setMatrixAt(i * 3 + j, m.compose(new THREE.Vector3(h.pos[0] + v.x, h.pos[1] + v.y, h.pos[2] + v.z), q, new THREE.Vector3(k, k, 1)));
      });
    });
  }
  // Light where the hands work.
  const lamp = (p, power, reach, color = 0xf2f8ff) => { const l = new THREE.PointLight(color, power, reach, 2); l.position.set(...p); group.add(l); return l; };
  lamp([DX, 2.7, -14.9], 7, 6.5); lamp([-39.2, 2.9, -16.2], 11, 8.5); lamp([-38.5, 2.9, -25.8], 9, 8); lamp([-49.6, 2.4, -28.5], 5, 5.5);

  // ------------------------------------------------------------- the state
  const st = {
    p: R.st.shift?.pump, v: def.ok.map(() => 0), pk: null, main: 1, lever: 0, wheel: 1, wheelA: 0, byA: 0, spinA: 0, tank: 0.08,
    fill: [0, 0, 0], bolt: new Float32Array(12), angle: 150, holdId: null, put: 0, roll: 0, turn: 0, vent: 0, was: null, ghost: -1, ghostK: 0, ghostFrom: null, key: '', screenKey: '', metersKey: '', digitsKey: '', clock: 0, pull: 0, shake: 0, lastBolt: 0,
  };
  const near = () => { const e = R.game.eyeWorld(); return dist(F().toSys([-38, 1.5, -19]), e); };

  function dial(gg, i, x, y, r) {
    const d = def.gauges[i];
    const a0 = Math.PI * 0.75, span = Math.PI * 1.5, at = (v) => a0 + span * clamp(v / d.max);
    gg.fillStyle = '#f7f9fa'; gg.beginPath(); gg.arc(x, y, r, 0, Math.PI * 2); gg.fill();
    gg.lineWidth = 22;
    gg.strokeStyle = '#e4b6ae'; gg.beginPath(); gg.arc(x, y, r - 22, a0, a0 + span); gg.stroke();
    gg.strokeStyle = '#35a45c'; gg.lineWidth = 30; gg.beginPath(); gg.arc(x, y, r - 22, at(d.norm[0]), at(d.norm[1])); gg.stroke();
    gg.strokeStyle = '#1a2026'; gg.fillStyle = '#1a2026'; gg.textAlign = 'center'; gg.textBaseline = 'middle';
    for (let v = 0; v <= d.max + 1e-6; v += d.step) {
      const a = at(v), c = Math.cos(a), e = Math.sin(a);
      gg.lineWidth = 6; gg.beginPath(); gg.moveTo(x + c * (r - 8), y + e * (r - 8)); gg.lineTo(x + c * (r - 40), y + e * (r - 40)); gg.stroke();
      gg.font = `700 34px ${FONT}`; gg.fillText(String(v), x + c * (r - 66), y + e * (r - 66));
    }
    gg.font = `600 32px ${FONT}`; gg.fillStyle = '#56616b'; gg.fillText(d.unit, x, y + r * 0.62);
  }
  /** Text as large as fits. */
  function fit(gg, text, x, y, px, max) {
    gg.font = `700 ${px}px ${FONT}`;
    const w = gg.measureText(text).width;
    if (w > max) gg.font = `700 ${px * max / w}px ${FONT}`;
    gg.fillText(text, x, y);
  }
  function drawBoard(p) {
    board.paint((gg, W, H) => {
      gg.fillStyle = '#1b2127'; gg.fillRect(0, 0, W, H);
      const lampsRow = [['ПИТАНИЕ', p.main, '#46d977'], ['ВОДА', p.valve, '#3fb6ee'], ['ЛЮК ОТКРЫТ', p.hatches.some((h) => h.open), '#ffb53d'], ['ЗАЩИТА', p.trip, '#ff4a38']];
      lampsRow.forEach(([t, on, c], i) => {
        const x = 60 + i * 510;
        gg.fillStyle = on ? c : '#3a444d'; gg.beginPath(); gg.arc(x + 26, 46, 24, 0, Math.PI * 2); gg.fill();
        if (on) { gg.fillStyle = 'rgba(255,255,255,0.55)'; gg.beginPath(); gg.arc(x + 20, 39, 8, 0, Math.PI * 2); gg.fill(); }
        gg.fillStyle = on ? '#f4f8fa' : '#8b98a2'; gg.font = `700 48px ${FONT}`; gg.textAlign = 'left'; gg.textBaseline = 'middle'; gg.fillText(t, x + 66, 48);
      });
      for (let i = 0; i < 5; i++) {
        const d = def.gauges[i], x = W / 2 + (i - 2) * 0.4 * W / 2.0, y = H / 2 - DY * W / 2.0;
        dial(gg, i, x, y, 0.163 * W / 2.0);
        gg.fillStyle = '#eef3f6'; gg.textAlign = 'center'; fit(gg, d.name, x, y + 206, 52, 396);
        gg.fillStyle = '#7fe0a0';
        const [a, b] = d.norm; fit(gg, a <= 0 ? `до ${num(b, b % 1 ? 1 : 0)} ${d.unit}` : `${num(a, a % 1 ? 1 : 0)}–${num(b, b % 1 ? 1 : 0)} ${d.unit}`, x, y + 260, 46, 396);
      }
    });
  }
  function drawDigits(p) {
    digits.paint((gg, W, H) => {
      gg.clearRect(0, 0, W, H);
      const live = p.lever || p.spin > 0.3, v = live ? p.gauges : p.peak ?? p.gauges;
      for (let i = 0; i < 5; i++) {
        const d = def.gauges[i], x = W / 2 + (i - 2) * 0.4 * W / 1.96;
        const off = (live && p.spin > 0.9) || (!live && p.peak) ? (v[i] > d.norm[1] + 0.05 ? 1 : v[i] < d.norm[0] - 0.05 ? -1 : 0) : 0;
        const c = off ? '#ff6a4e' : (live || p.peak) ? '#7fe0a0' : '#93a2ad';
        gg.fillStyle = '#0c1116'; gg.beginPath(); gg.roundRect(x - 142, 4, 284, H - 8, 10); gg.fill();
        gg.fillStyle = c; gg.font = `700 46px ${FONT}`; gg.textAlign = 'center'; gg.textBaseline = 'middle';
        gg.fillText(`${off > 0 ? '▲ ' : off < 0 ? '▼ ' : ''}${num(v[i], d.max > 20 ? 0 : 1)} ${d.unit}`, x, H / 2 + 2);
      }
    });
  }
  /** The three rows of the table of faults: where the marks are pressed. */
  const rowY = (H, i) => 118 + i * 88;
  function drawScreen(p, hot) {
    screen.paint((gg, W, H) => {
      gg.fillStyle = '#08141b'; gg.fillRect(0, 0, W, H);
      const status = p.works ? (p.bypass ? ['РАБОТАЕТ ПО ОБВОДУ · 40 %', '#ffb53d'] : ['НАСОС РАБОТАЕТ', '#5fe08a'])
        : p.lever ? [p.test_left != null ? `ПРОБНЫЙ ПУСК · ${Math.ceil(p.test_left)} с` : 'РАЗГОН', '#4fd6ff'] : p.trip ? ['СТОИТ · СРАБОТАЛА ЗАЩИТА', '#ff6a5e'] : ['НАСОС СТОИТ', '#ffb53d'];
      gg.fillStyle = '#10303c'; gg.fillRect(0, 0, W, 66);
      gg.fillStyle = status[1]; gg.fillRect(0, 66, W, 5);
      gg.textBaseline = 'middle'; gg.textAlign = 'left'; gg.font = `700 42px ${FONT}`; gg.fillText(status[0], 26, 35);
      const table = (p.step === 'find' || p.step === 'test' || p.step === 'spin' || p.step === 'main' || p.step === 'valve') && !p.found && !p.works && !p.hatches.some((h) => h.open);
      if (table) {
        def.nodes.forEach((n, i) => {
          const y = rowY(H, i), m = p.mark?.node === n.id ? p.mark : null, ready = !!p.peak && !p.lever;
          gg.fillStyle = i % 2 ? '#0c1c24' : '#0f232d'; gg.fillRect(0, y - 40, W, 84);
          gg.fillStyle = '#cfe0e8'; gg.textAlign = 'left'; gg.font = `600 38px ${FONT}`;
          let px = 38; while (gg.measureText(n.sign).width > W - 372 && px > 26) { px -= 1; gg.font = `600 ${px}px ${FONT}`; }
          gg.fillText(n.sign, 26, y + 2);
          const bx = W - 318, on = hot === i && ready;
          gg.fillStyle = m ? (m.right ? '#1f6b3c' : '#6b251c') : ready ? (on ? '#e8752a' : '#1f4a5a') : '#172a33';
          gg.beginPath(); gg.roundRect(bx, y - 34, 296, 72, 12); gg.fill();
          gg.fillStyle = ready ? '#ffffff' : '#5d7480'; gg.textAlign = 'center'; gg.font = `700 40px ${FONT}`;
          gg.fillText(m && !m.right ? (m.wait > 0 ? 'не то' : n.title.toUpperCase()) : n.title.toUpperCase(), bx + 148, y + 3);
        });
        return;
      }
      gg.fillStyle = '#93a9b3'; gg.font = `600 36px ${FONT}`; gg.fillText(p.works ? 'Сейчас' : 'Дальше', 26, 116);
      gg.fillStyle = '#eaf6ff';
      let y = 176; gg.font = `700 48px ${FONT}`;
      for (const l of wrap(gg, p.next, W - 60)) { gg.fillText(l, 26, y); y += 58; }
      if (p.works) {
        gg.fillStyle = '#12303c'; gg.fillRect(26, H - 84, W - 52, 40);
        gg.fillStyle = '#3fb6ee'; gg.fillRect(26, H - 84, (W - 52) * p.tank, 40);
        gg.fillStyle = '#eaf6ff'; gg.font = `600 32px ${FONT}`; gg.fillText(`бак ${Math.round(p.tank * 100)} %`, 40, H - 63);
      } else if (p.found) {
        const m = def.nodes.find((n, i) => p.hatches[i].node?.bad || p.mark?.node === n.id && p.mark.right);
        if (m) { gg.fillStyle = '#ffb53d'; gg.font = `600 36px ${FONT}`; gg.fillText(`${m.title}: ${m.damage}`, 26, H - 46); }
      }
    });
  }
  function drawMeters(p) {
    meters.paint((gg, W, H) => {
      const h = H / 3;
      for (let i = 0; i < 3; i++) {
        const n = def.nodes[i].probe, r = p.reading?.hatch === i ? p.reading : null, y = i * h;
        gg.fillStyle = r ? '#0a1a14' : '#10161b'; gg.fillRect(0, y, W, h);
        gg.textAlign = 'center'; gg.textBaseline = 'middle';
        if (!r) { gg.fillStyle = '#8fa1ac'; gg.font = `600 66px ${FONT}`; gg.fillText('приложите', W / 2, y + h * 0.36); gg.fillText('тестер', W / 2, y + h * 0.64); continue; }
        gg.fillStyle = '#b9c7cf'; fit(gg, n.name, W / 2, y + h * 0.17, 64, W - 30);
        gg.fillStyle = r.ok ? '#7fe0a0' : '#ff6a4e'; gg.font = `700 128px ${FONT}`; gg.fillText(r.value == null ? 'пусто' : `${num(r.value, r.value % 1 ? 1 : 0)} ${n.unit}`, W / 2, y + h * 0.49);
        gg.fillStyle = '#eef3f6'; gg.font = `600 58px ${FONT}`;
        gg.fillText(r.ok ? `в норме` : (n.norm[0] <= 0 ? `норма до ${n.norm[1]} ${n.unit}` : `норма от ${n.norm[0]} ${n.unit}`), W / 2, y + h * 0.84);
      }
    });
  }
  function wrap(gg, text, max) {
    const out = []; let line = '';
    for (const w of String(text ?? '').split(' ')) { const t = line ? `${line} ${w}` : w; if (gg.measureText(t).width > max && line) { out.push(line); line = w; } else line = t; }
    if (line) out.push(line);
    return out.slice(0, 3);
  }
  function redraw(p) {
    const key = [p.main, p.valve, p.trip, p.hatches.map((h) => h.open)].join();
    if (key !== st.key) { st.key = key; drawBoard(p); }
    const hot = focus?.kind === 'mark' ? focus.i : -1;
    const sk = [p.works, p.bypass, p.lever, p.trip, p.step, p.next, p.found, p.peak ? 1 : 0, p.mark?.node, p.mark?.right, p.mark?.wait > 0, p.test_left == null ? '' : Math.ceil(p.test_left), p.works ? Math.round(p.tank * 50) : 0, hot].join('|');
    if (sk !== st.screenKey) { st.screenKey = sk; drawScreen(p, hot); }
    const mk = JSON.stringify(p.reading);
    if (mk !== st.metersKey) { st.metersKey = mk; drawMeters(p); }
    const dk = (p.lever || p.spin > 0.3 ? p.gauges : p.peak ?? p.gauges).map((v) => v.toFixed(1)).join() + (p.lever ? 'l' : p.peak ? 'p' : '') + (p.spin > 0.9);
    if (dk !== st.digitsKey) { st.digitsKey = dk; drawDigits(p); }
  }

  // ---------------------------------------------------------- what is touched
  const tmp = new THREE.Vector3();
  const local = (i, x, y, z) => { tmp.set(x, y, z).applyEuler(lids[i].rot); return [hatches[i].pos[0] + tmp.x, hatches[i].pos[1] + tmp.y, hatches[i].pos[2] + tmp.z]; };
  const inHand = () => { const p = R.st.person; return p?.hand?.id ? p.hand : p?.hands?.id ? p.hands : null; };
  let focus = null;
  function targets(p) {
    const f = F(), out = [], hand = inHand();
    const add = (o, l, r, reach = 2.55) => out.push({...o, p: f.toSys(l), r, reach});
    add({kind: 'main'}, C.main, 0.13);
    add({kind: 'lever'}, [C.lever[0], C.lever[1] + 0.06, C.lever[2]], 0.13);
    if (!p.found && !p.works && !p.hatches.some((h) => h.open)) for (let i = 0; i < 3; i++) add({kind: 'mark', i}, markAt(i), 0.05);
    add({kind: 'wheel'}, C.wheel, 0.24);
    add({kind: 'bypass'}, C.bypass, 0.24);
    dress.panes.forEach((list, i) => { for (const q of list) add({kind: 'glass', i}, q, 0.17); });
    for (let i = 0; i < 3; i++) {
      const h = p.hatches[i];
      if (hand?.kind === 'tester') { add({kind: 'probe', i}, local(i, 0.78, -0.1, D), 0.2); add({kind: 'probe', i}, local(i, 0, 0, D), 0.4); continue; }
      if (h.open) {
        add({kind: h.node ? 'node' : 'seat', i}, local(i, 0, 0, SEAT + 0.1), 0.3);
        add({kind: 'close', i}, local(i, -0.475 + Math.cos(OPEN) * 0.46, 0, D - Math.sin(OPEN) * 0.46), 0.34);
        continue;
      }
      const left = h.bolts.map((b, k) => [b, k]).filter(([b]) => !b);
      if (hand?.kind === 'wrench' && left.length) { for (const [, k] of left) { const [x, y] = corners()[k]; add({kind: 'bolt', i, k}, local(i, x, y, D + 0.06), 0.09); } } else add({kind: left.length ? 'shut' : 'open', i}, local(i, 0, 0, D), 0.42);
    }
    return out;
  }
  const markAt = (i) => {
    const v = new THREE.Vector3(((1160 - 170) / 1160 - 0.5) * 1.16, (0.5 - rowY(385, i) / 385) * 0.385, 0.012).applyEuler(screen.mesh.rotation);
    return [screen.mesh.position.x + v.x, screen.mesh.position.y + v.y, screen.mesh.position.z + v.z];
  };
  const act = (what, more, at) => R.act('shift_pump', {do: what, ...more}, at);
  const ask = (t, id) => focus && focus.kind === t.kind && focus.i === t.i && focus.k === t.k && !!id;

  function press(code) {
    if (code !== 'KeyE' || !focus || !st.p) return false;
    const t = focus, p = st.p, snd = (name, o = {}) => R.sfx(name, {gain: 0.7, at: t.p, ...o});
    switch (t.kind) {
      case 'main': { carry.hand('turn', t.p, {s: 0.5, at: 0.4, R: 0.02}); const r = act('main', {}, t.p); if (r.ok) snd('mains', {gain: 0.9, on: r.on}); return true; }
      case 'lever': { carry.hand('lever', t.p, {s: 0.6, at: 0.4, R: 0.03}); const r = act('lever', {}, t.p); snd(r.ok ? 'start_lever' : 'ui', r.ok ? {on: r.on} : {kind: 'deny'}); return true; }
      case 'mark': {
        carry.hand('press', t.p, {s: 0.45, at: 0.35});
        const r = act('mark', {node: def.nodes[t.i].id}, t.p);
        if (r.ok && r.right) { snd('ui', {kind: 'confirm'}); R.toast(`Причина найдена: ${def.nodes[t.i].title.toLowerCase()}`, `${def.nodes[t.i].damage} · снимите питание и давление`, 5); } else if (r.ok) { snd('ui', {kind: 'deny'}); R.toast('Проверка линии: здесь всё исправно', 'сверьте стрелки ещё раз, поможет тестер', 4); } else snd('ui', {kind: 'deny'});
        return true;
      }
      case 'glass': carry.hand('press', t.p, {s: 0.5, at: 0.35}); snd('knock', {full: dress.flow(t.i).full, delay: 0.12}); return true;
      case 'wheel': carry.stay(() => rim(C.wheel, st.wheelA), () => R.holdK('pump-wheel') > 0, {two: true, grab: 0.021}); return R.hold('pump-wheel', 1.1, () => { const r = act('valve', {}, t.p); snd(r.ok ? 'clunk' : 'ui', r.ok ? {gain: 0.5} : {kind: 'deny'}); if (r.ok && r.open) snd('pipes_fill', {gain: 0.45, delay: 0.1}); }, {keep: () => ask(t, 1)});
      case 'bypass': st.pull = 0.01; carry.stay(() => rim(C.bypass, -st.byA * Math.PI * 2), () => st.pull > 0, {two: true, grab: 0.021}); return R.hold('pump-bypass', 600, () => {}, {keep: () => ask(t, 1)});
      case 'probe': carry.stay(t.p, () => R.holdK('pump-probe') > 0, {tool: true}); return R.hold('pump-probe', 0.8, () => { const r = act('probe', {hatch: t.i}, t.p); if (r.ok) snd('ui', {kind: r.fits ? 'confirm' : 'deny'}); else snd('ui', {kind: 'deny'}); }, {keep: () => focus?.kind === 'probe' && focus.i === t.i});
      case 'bolt': carry.hand('turn', F().toSys(local(t.i, corners()[t.k][0] + 0.05, corners()[t.k][1] - 0.14, D + 0.1)), {s: 0.85, at: 0.5, R: 0.0155, tool: true}); return R.hold(`pump-bolt-${t.i}-${t.k}`, 0.75, () => bolt(t), {keep: () => focus?.kind === 'bolt' && focus.i === t.i && focus.k === t.k});
      case 'shut': R.toast(p.main || p.press > 0.2 ? 'Сначала снимите питание и давление' : 'Нужен силовой ключ: он на полке с запчастями', p.main || p.press > 0.2 ? 'рубильник на пульте, синий вентиль у насоса' : ''); snd('clink', {gain: 0.4}); return true;
      case 'open': { carry.hand('pull', F().toSys(local(t.i, 0.27, 0, D + 0.08)), {s: 0.7, at: 0.35, R: 0.016}); const r = act('lid', {hatch: t.i}, t.p); if (r.ok) { snd('lid_open', {gain: 0.6}); breathe(t.i, !!r.bad); if (r.bad) R.toast(`${def.nodes[t.i].title}: ${def.nodes[t.i].damage}`, 'E — снять узел, запасной на полке у стены', 5); } return true; }
      case 'close': { carry.hand('reach', t.p, {s: 0.6, at: 0.4}); const r = act('lid', {hatch: t.i}, t.p); if (r.ok) { snd('lid_shut', {gain: 0.7}); if (r.fixed) R.toast('Узлы в порядке, люки закрыты', 'вентиль подачи, рубильник, рычаг на пуск', 6); } return true; }
      case 'node': {
        const n = p.hatches[t.i].node;
        const take = () => carry.grab({...seatOf(t.i), at: t.p, act: () => { const r = act('take', {hatch: t.i}, t.p); if (r.ok) { snd('node_out', {gain: 0.8, broken: !!n?.bad}); if (n?.bad) breathe(t.i, false); } return r; }});
        if (n?.bad) { take(); return true; }
        // A sound node: a press shuts the hatch, a hold takes it out.
        return R.hold('pump-take', 0.9, take, {tap: () => { focus = {...t, kind: 'close'}; press('KeyE'); }, keep: () => focus?.kind === 'node' && focus.i === t.i});
      }
      case 'seat': {
        const h = p.hold;
        if (!h) { R.toast('Место пустое', `нужен узел «${def.nodes[t.i].name.toLowerCase()}» с полки`); return true; }
        const r = act('put', {hatch: t.i, angle: st.angle}, t.p);
        if (r.ok) { st.put = 1.35; st.roll = near180(st.angle) * Math.PI / 180; snd('node_in', {gain: 0.9}); R.toast('Узел сел на место', 'E на крышке — закрыть люк', 4); } else snd('clink', {gain: 0.5});
        return true;
      }
      default: return false;
    }
  }
  /** A point of a wheel's rim that turns with it. */
  const rim = (c, a) => F().toSys([c[0] - Math.sin(a) * 0.2, c[1] + Math.cos(a) * 0.2, c[2] + 0.03]);
  const near180 = (a) => (a > 180 ? a - 360 : a);
  function bolt(t) {
    const r = act('bolt', {hatch: t.i, bolt: t.k}, t.p);
    if (r.shock) { R.sfx('arc', {gain: 1, at: t.p}); R.sfx('hit', {gain: 0.5}); st.shake = 1; sparks(t.p, lids[t.i].rot, 46); R.toast('Удар током: питание не было снято', 'защита отключила насос', 5); return; }
    if (r.ok) { st.lastBolt = g.t; R.sfx('bolt_free', {gain: 0.8, at: t.p}); } else R.sfx('ui', {kind: 'deny', gain: 0.5});
  }
  // ---- what is seen in the air: sparks, cold steam, drops
  const dirSys = (l) => F().dirToSys(l);
  function sparks(p, rot, n) { tmp.set(0, 0.25, 1).applyEuler(rot); R.dust?.emit?.({p, v: dirSys([tmp.x * 2.4, tmp.y * 2.4 + 0.6, tmp.z * 2.4]), n, spread: 1.9, size: 0.018, life: 0.75, kind: 'spark', jitter: 0.03}); }
  /** An open lid lets out what stood behind it: cold steam, and drops when the node is broken. */
  function breathe(i, wet) {
    tmp.set(0, -0.1, 1).applyEuler(lids[i].rot);
    const v = dirSys([tmp.x * 0.5, 0.06, tmp.z * 0.5]);
    for (const x of [-0.3, 0, 0.3]) { const p = F().toSys(local(i, x, -0.3, D)); tmp.set(0, -0.1, 1).applyEuler(lids[i].rot); R.dust?.emit?.({p, v, n: 5, spread: 0.16, size: 0.16, life: 1.5, kind: 'steam', jitter: 0.12}); if (wet) R.dust?.emit?.({p, v: dirSys([tmp.x * 0.4, 0, tmp.z * 0.4]), n: 6, spread: 0.2, size: 0.03, life: 0.9, kind: 'water', jitter: 0.08}); }
  }
  /** A jet of the relief valve beside the inlet wheel while the pressure goes. */
  const VENT = [C.wheel[0] + 0.17, 1.3, -17.4];
  function vent(dt, k) {
    st.vent -= dt;
    if (st.vent > 0) return;
    st.vent = 0.06;
    R.dust?.emit?.({p: F().toSys(VENT), v: dirSys([1.5 * k + 0.2, 0.5 * k, 1.1 * k]), n: 2, spread: 0.22, size: 0.07 + 0.08 * k, life: 0.9, kind: 'steam', jitter: 0.015});
  }

  function wheelTurn(d) {
    if (focus?.kind !== 'seat' || !st.p?.hold) return false;
    st.angle = (st.angle + (d > 0 ? 15 : -15) + 360) % 360;
    R.sfx('tick', {gain: 0.5, at: focus.p});
    if (off(st.angle) <= def.angle_ok) R.sfx('soft', {gain: 0.6, at: focus.p});
    return true;
  }
  const off = (a) => Math.min(a, 360 - a);

  const HINT = {
    main: (p) => [p.main ? 'Рубильник включён' : 'Рубильник выключен', p.main ? 'E — снять питание' : 'E — включить питание'],
    lever: (p) => (p.lever ? ['Рычаг на пуске', 'E — остановить'] : [p.step === 'start' ? 'Рычаг пуска: всё готово' : 'Рычаг пуска', p.step === 'start' ? 'E — пустить насос' : 'E — пробный пуск']),
    mark: (p, t) => (p.peak ? [`Причина: ${def.nodes[t.i].title.toLowerCase()}?`, 'E — отметить на пульте'] : ['Таблица неисправностей', 'сначала пробный пуск: рычаг справа']),
    glass: (p, t) => { const w = dress.flow(t.i); return [`Окно трубы: ${['до фильтра', 'после фильтра', 'в бак'][t.i]}`, w.full < 0.25 ? 'пусто' : w.v > 0.7 ? 'вода бежит ровно' : w.v > 0.02 ? 'вода еле ползёт' : 'вода стоит']; },
    wheel: (p) => [`Вентиль подачи ${p.valve ? 'открыт' : 'закрыт'} · ${num(p.press)} бар`, R.holdK('pump-wheel') > 0 ? R.squares(R.holdK('pump-wheel')) : `держите E — ${p.valve ? 'закрыть' : 'открыть'}`],
    bypass: (p) => (p.bypass ? ['Обвод открыт', 'насос идёт вполсилы'] : [`Аварийный обвод ${Math.round(p.bypass_s)} из ${def.bypass_hold_s} с`, p.bypass_s > 0 ? R.squares(p.bypass_s / def.bypass_hold_s) : 'держите E — насос пойдёт на 40 %, ненадолго']),
    probe: (p, t) => { const r = p.reading?.hatch === t.i ? p.reading : null, n = def.nodes[t.i].probe; return r ? [`${n.name}: ${r.value == null ? 'пусто' : `${num(r.value, r.value % 1 ? 1 : 0)} ${n.unit}`}`, r.ok ? 'в норме, причина не здесь' : 'вне нормы: причина здесь'] : [`Тестер · ${def.nodes[t.i].title.toLowerCase()}`, R.holdK('pump-probe') > 0 ? R.squares(R.holdK('pump-probe')) : 'держите E — измерить']; },
    bolt: (p, t) => { const left = p.hatches[t.i].bolts.filter((b) => !b).length, k = R.holdK(`pump-bolt-${t.i}-${t.k}`); return [p.main ? 'Питание не снято: ударит током' : p.press > 0.2 ? `Под давлением ${num(p.press)} бар` : `Болт · осталось ${left}`, k > 0 ? R.squares(k) : p.main || p.press > 0.2 ? 'снимите питание и давление' : 'держите E — вывернуть']; },
    shut: (p, t) => [`Люк «${def.nodes[t.i].title}» · четыре болта`, p.main ? 'питание включено' : p.press > 0.2 ? `давление ${num(p.press)} бар` : 'нужен силовой ключ в руке'],
    open: (p, t) => [`Люк «${def.nodes[t.i].title}»`, 'E — открыть'],
    close: (p, t) => [`Крышка «${def.nodes[t.i].title}»`, 'E — закрыть'],
    node: (p, t) => { const n = def.nodes[t.i], bad = p.hatches[t.i].node?.bad; return bad ? [`${n.title}: ${n.damage}`, 'E — снять узел'] : [`${n.title}: узел исправен`, R.holdK('pump-take') > 0.3 ? R.squares(R.holdK('pump-take')) : 'E — закрыть люк · держите E — снять']; },
    seat: (p, t) => { const n = def.nodes[t.i]; if (!p.hold) return ['Место пустое', `нужен узел с полки: ${n.name.toLowerCase()}`]; if (p.hold.node !== n.id) return ['Не подходит по месту', `сюда идёт ${n.name.toLowerCase()}`]; return off(st.angle) <= def.angle_ok ? ['Метки совпали', 'E — поставить на место'] : ['Совместите метки', 'колесо мыши — повернуть узел']; },
  };

  // -------------------------------------------------------------- each frame
  const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), v3 = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), eu = new THREE.Euler(), col = new THREE.Color();
  const angleOf = (i, v) => { const d = def.gauges[i]; return Math.PI * 0.75 - Math.PI * 1.5 * clamp(v / d.max, -0.02, 1.03); };
  let live = false, wayOf = null;

  function step(dt) {
    const p = R.st.shift?.pump;
    if (!p) return;
    st.p = p;
    live = near() < 45;
    group.visible = near() < 160;
    if (!live) { focus = null; return; }
    const free = !g.seated && !g.anim && !g.pose;
    focus = free && near() < 17 ? R.gaze(targets(p)) : null;
    // The held bypass: the core counts the pulls.
    if (st.pull > 0) {
      if (focus?.kind === 'bypass' && g.keys.has('KeyE') && !p.bypass) {
        st.pull += dt;
        if (st.pull > 0.25) { st.pull = 0.01; const r = R.act('shift_pump', {do: 'bypass'}, focus.p, 2.55, {quiet: true}); if (!r.ok) { R.toast(r.reason); st.pull = 0; } else if (r.open) { st.pull = 0; R.toast('Обвод открыт: насос пошёл вполсилы', 'надолго его не хватит', 5); R.sfx('pipes_fill', {gain: 0.9, at: focus.p}); R.sfx('start_lever', {gain: 0.7, at: focus.p, on: true, delay: 0.1}); } else R.sfx('wheel_turn', {gain: 0.5, at: focus.p, k: p.bypass_s / def.bypass_hold_s}); }
      } else st.pull = 0;
    }
    // The ratchet of the wrench, the squeal of the wheel.
    const bk = focus?.kind === 'bolt' ? R.holdK(`pump-bolt-${focus.i}-${focus.k}`) : 0;
    st.clock -= dt;
    if (st.clock <= 0) {
      st.clock = R.holdK('pump-wheel') > 0 ? 0.17 : 0.085;
      if (bk > 0) R.sfx('ratchet', {gain: 0.5, at: focus.p, k: bk});
      if (R.holdK('pump-wheel') > 0 && focus) R.sfx('wheel_turn', {gain: 0.6, at: focus.p, k: R.holdK('pump-wheel')});
    }
    // What the machine does by itself: the protection trips, the water comes.
    const was = st.was;
    if (was) {
      const at = F().toSys([-37, 1.6, -18.4]);
      if (p.trip && !was.trip && !p.shock) R.sfx('trip', {gain: 0.8, at: F().toSys([DX, 1.6, -16])});
      if (p.works && !was.works) { R.sfx('pipes_fill', {gain: 1, at}); R.sfx('ui', {kind: 'confirm', gain: 0.5, at: F().toSys([DX, 1.6, -16])}); }
    }
    st.was = {trip: p.trip, works: p.works};
    if (!p.valve && p.press > 0.12) vent(dt, clamp(p.press / 3, 0.15, 1));
    if (p.hold && st.holdId !== p.hold.thing) { st.holdId = p.hold.thing; st.angle = 75 + (Math.round(hash(p.hold.thing.length + g.t, 3) * 12)) * 15; }
    // The right spare before its seat: both hands bring it there and hold it.
    const gi = focus?.kind === 'seat' && p.hold?.node === def.nodes[focus.i].id ? focus.i : -1;
    if (gi !== st.ghost) {
      st.ghost = gi; st.ghostK = 0; st.ghostFrom = null;
      if (gi >= 0) carry.stay(() => F().toSys(local(gi, 0, -0.2, SEAT + 0.32)), () => st.ghost === gi, {two: true, grab: 0.03, tool: true, thing: () => 'hide'});
    }
    redraw(p);
  }

  /** To the pump while it is looked for, back to the dock when it runs and the truck waits for its water. */
  function leads() {
    const w = R.st.story?.list?.find((x) => x.id === 'water'), now = w?.status === 'active' ? w.steps.find((x) => x.now)?.id : null, p = R.st.shift?.pump;
    if (now === 'find' && !p?.found) return 1;
    if (now === 'fill') return -1;
    return !p?.found && !p?.works && R.st.shift?.jobs?.some((j) => j.id === 'shift_pump' && j.status === 'taken') ? 1 : 0;
  }
  function animate(dt) {
    if (group.visible) { if (R.st !== wayOf) { wayOf = R.st; way.run(leads()); } way.tick(dt); }
    const p = st.p;
    if (!p || !live) return;
    const vib = p.spin * (p.gauges[4] ?? 0);
    st.shake = Math.max(0, st.shake - dt * 2.4);
    const jx = Math.sin(g.t * 71) * vib * 0.00035, jy = Math.sin(g.t * 93 + 1) * vib * 0.0003;
    group.position.set(jx, jy, 0);
    // Needles: heavy, a little late, trembling with the machine.
    for (let i = 0; i < 5; i++) {
      st.v[i] = ease(st.v[i], p.gauges[i], dt, 5);
      const v = st.v[i] + Math.sin(g.t * (31 + i * 7)) * vib * def.gauges[i].max * 0.0009;
      place(needles, i, angleOf(i, v));
      place(drag, i, angleOf(i, p.peak ? p.peak[i] : -1), p.peak ? 1 : 0);
    }
    needles.instanceMatrix.needsUpdate = true; drag.instanceMatrix.needsUpdate = true;
    st.main = ease(st.main, p.main ? 1 : 0, dt, 16);
    handle.rotation.z = (1 - st.main) * Math.PI / 2;
    st.lever = ease(st.lever, p.lever ? 1 : 0, dt, 12);
    armTurn.rotation.x = 0.62 - st.lever * 1.24;
    const wk = R.holdK('pump-wheel');
    st.wheel = ease(st.wheel, p.valve ? 1 : 0, dt, 9);
    st.wheelA = (st.wheel * 2 + (p.valve ? -wk : wk) * 1.6) * Math.PI * 2;
    wheelIn.rotation.z = st.wheelA;
    st.byA = ease(st.byA, p.bypass ? 4 : p.bypass_s / def.bypass_hold_s * 4, dt, 7);
    wheelBy.rotation.z = -st.byA * Math.PI * 2;
    st.spinA += dt * p.spin * 46 * (p.bypass ? 0.45 : 1);
    rotorMesh.rotation.z = -st.spinA;
    dress.animate(p, dt, st.spinA * (p.gauges[4] > 7 ? 0.08 : 1));
    st.tank = ease(st.tank, p.tank, dt, 3);
    waterMesh.scale.y = Math.max(0.01, 1.92 * st.tank);
    // Lids and bolts.
    for (let i = 0; i < 3; i++) {
      const L = lids[i], h = p.hatches[i];
      const to = h.open ? OPEN : 0;
      L.v += ((to - L.angle) * 60 - L.v * 11) * dt; L.angle += L.v * dt;
      if (L.angle > 0) { L.angle = 0; L.v *= -0.2; }
      L.turn.rotation.y = L.angle;
      L.turn.updateMatrixWorld?.();
      corners().forEach(([x, y], k) => {
        const id = i * 4 + k, hold = R.holdK(`pump-bolt-${i}-${k}`);
        st.bolt[id] = h.bolts[k] ? 1 : hold > 0 ? hold : ease(st.bolt[id], 0, dt, 5);
        const b = st.bolt[id];
        v3.set(0.475 + x, y, 0.036 + b * 0.034); eu.set(0, 0, -b * Math.PI * 5);
        m4.compose(v3, q4.setFromEuler(eu), one);
        m4.premultiply(M2(L));
        bolts.setMatrixAt(id, m4);
      });
      // The node behind the lid, or the spare held before its seat.
      const N = nodes[i], ajar = Math.abs(L.angle) > 0.05;
      const inside = h.node ?? null;
      N.bad.visible = ajar && !!inside?.bad;
      N.good.visible = ajar && !!inside && !inside.bad;
      const ghost = st.ghost === i && !!p.hold;
      if (N.good.visible || N.bad.visible) {
        const M = N.bad.visible ? N.bad : N.good;
        st.put = N.good.visible ? Math.max(0, st.put - dt * 5) : 0;
        st.roll = N.good.visible ? ease(st.roll, 0, dt, 9) : 0;
        M.scale.setScalar(1);
        seat(M, i, SEAT + st.put * 0.2, st.roll);
        const spin = i === 2 && p.spin > 0 ? st.spinA : 0;
        if (spin) M.rotateX(spin);
      } else if (ghost) {
        const M = p.hold.bad ? N.bad : N.good;
        M.visible = true;
        st.turn = st.ghostK === 0 ? near180(st.angle) : st.turn + near180(((st.angle - st.turn) % 360 + 360) % 360) * (1 - Math.exp(-dt * 16));
        seat(M, i, SEAT + 0.27 + Math.sin(g.t * 2.1) * 0.006, st.turn * Math.PI / 180);
        // It comes off the palm: from where the hand held it.
        if (!st.ghostFrom) { const h = R.hands?.held?.(), c = R.game.camera().eye; if (h) { h.group.getWorldPosition(v3); st.ghostFrom = F().toLocal([v3.x + c[0], v3.y + c[1], v3.z + c[2]]); } else st.ghostK = 1; }
        st.ghostK = Math.min(1, st.ghostK + dt / 0.24);
        const gk = st.ghostK * st.ghostK * (3 - 2 * st.ghostK), sm = OUT[def.nodes[i].id].small;
        if (gk < 1 && st.ghostFrom) { M.position.lerp(v3.set(...st.ghostFrom), 1 - gk); M.scale.setScalar(sm + (1 - sm) * gk); } else M.scale.setScalar(1);
      }
      const danger = p.main ? 0xff4130 : 0x68747e, press = p.press > 0.2 ? 0xff4130 : 0x68747e;
      lampMesh.setColorAt(i * 3, col.set(danger)); lampMesh.setColorAt(i * 3 + 1, col.set(press));
      lampMesh.setColorAt(i * 3 + 2, col.set(ghost && off(st.angle) <= def.angle_ok ? 0x46d977 : 0xf2c230));
    }
    bolts.instanceMatrix.needsUpdate = true;
    lampMesh.instanceColor.needsUpdate = true;
  }
  const M3 = new THREE.Matrix4(), M5 = new THREE.Matrix4();
  function M2(L) { L.pivot.updateMatrix(); L.turn.updateMatrix(); return M3.multiplyMatrices(L.pivot.matrix, M5.copy(L.turn.matrix)); }
  function seat(M, i, z, roll) {
    const v = local(i, 0, 0, z);
    M.position.set(...v);
    M.quaternion.setFromEuler(lids[i].rot).multiply(q4.setFromEuler(eu.set(0, 0, roll)));
  }
  function place(mesh, i, a, k = 1) {
    v3.set((i - 2) * 0.4, DY, 0); eu.set(0, 0, a);
    mesh.setMatrixAt(i, m4.compose(v3, q4.setFromEuler(eu), k ? one : ZERO));
  }
  drawBoard(st.p ?? {main: true, valve: true, trip: true, hatches: [{}, {}, {}]});

  return {
    step, animate, press, wheel: wheelTurn, group,
    prompt: () => (focus && st.p ? HINT[focus.kind]?.(st.p, focus) ?? null : null),
    get focus() { return focus; },
    /** For the bots: the system point of a control or of a part of a hatch. */
    point: (what, i = 0, k = 0) => {
      const f = F(), c = corners()[k];
      return f.toSys({main: C.main, lever: [C.lever[0], C.lever[1] + 0.06, C.lever[2]], wheel: C.wheel, bypass: C.bypass}[what]
        ?? {mark: () => markAt(i), bolt: () => local(i, c[0], c[1], D + 0.06), hatch: () => local(i, 0, 0, D), socket: () => local(i, 0.78, -0.1, D), node: () => local(i, 0, 0, SEAT + 0.1),
          lid: () => local(i, -0.475 + Math.cos(OPEN) * 0.46, 0, D - Math.sin(OPEN) * 0.46)}[what]());
    },
    get angle() { return st.angle; },
    /** The machine tells its trouble by ear: air in a clog, a groan at a shut valve, knocks of a torn coupling. */
    voices(T, ear) {
      const p = st.p;
      if (!p || !group.visible) return;
      const f = F(), body = f.toSys([-37, 1.8, -20]), dd = dist(body, ear.eye), G5 = p.gauges, sp = Math.max(0.15, p.spin);
      // The ear hears what the needles show.
      const strain = clamp((G5[3] / sp - 5.8) / 1.9), knock = clamp((G5[4] / sp - 5.8) / 4), air = clamp((G5[0] - 3.25) / 0.45 * p.spin);
      if (p.spin > 0.02) T.pump_run = {
        gain: 0.5 * Math.min(1, p.spin * 1.4) * ear.fall(dd, 5.5, 90), pos: ear.toEar(body), spin: p.spin * (p.bypass ? 0.6 : 1), lp: dd < 12 ? 1900 : 900,
        strain, knock, air: Math.max(air, p.bypass ? 0.25 : 0), flow: 1 - 0.8 * knock,
      };
      const flow = p.works ? (p.bypass ? 0.45 : 1) : p.spin > 0.6 ? 0.25 : 0;
      if (flow > 0) { const at = f.toSys([SG[0], 2.6, SG[2]]); T.pump_flow = {gain: 0.22 * flow * ear.fall(dist(at, ear.eye), 2.6, 40), pos: ear.toEar(at)}; }
      if (!p.valve && p.press > 0.12) { const at = f.toSys(VENT); T.pump_hiss = {gain: 0.34 * clamp(p.press / 3, 0.1, 1) * ear.fall(dist(at, ear.eye), 1.8, 30), pos: ear.toEar(at), press: clamp(p.press / 3)}; }
    },
  };
}
const ZERO = new THREE.Vector3(0, 0, 0), AZ = new THREE.Vector3(0, 0, 1);
const CORNERS = [[-BOLT[0], BOLT[1]], [BOLT[0], BOLT[1]], [BOLT[0], -BOLT[1]], [-BOLT[0], -BOLT[1]]];
function corners() { return CORNERS; }

/** A round lamp with a bright rim, seen from the front. */
class RoundLamp extends THREE.CircleGeometry { constructor() { super(0.028, 24); } }
