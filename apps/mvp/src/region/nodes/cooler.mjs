// The cooling loop: a radiator that opens like a wing, two gas struts take it
// over. Between the valves is a glass where the coolant runs past a little
// rotor: what stands still there is what is broken. Under the wing, on a plate
// of its own, are the two sockets of the probes; from outside nothing tells
// that they are there. The red slider is the pump; two bayonet valves (pressed
// in, then a quarter turn) shut the pipes before a wet unit comes out.
import {THREE, C, DEG, PI, slab, plateOf, heads, name, lathe, cyl, ring, tube, handle, print, glass, once, flat, part, line, lerp, clamp} from './common.mjs';

const TOP = 0.158, FACE = 0.062, A = [0.2575, -0.145, 0.046], WING = [0.2575, -0.105, 0.012], UP = new THREE.Vector3(0, 1, 0);
/** The panel under the wing: the middle of its plate, the mouths of the two sockets. */
const PANEL = [-0.159, -0.071], SOCKET = {a: [-0.174, -0.046, 0.03], b: [-0.174, -0.102, 0.03]};
export default {
  id: 'cooler', eye: [0, 0.22, 1.06], look: [0, -0.06, 0.08], size: 0.28, tester: [-0.50, 0.02, 0.05],
  tape: {w: 0.29, d: 0.105},
  // On a vehicle, mended by hand (diag/module.mjs): where the eyes kneel, the
  // small lamp as it is seen from afar, the line of small print on the wing.
  house: {cover: 0, eye: [0, 0.44, 1.25], lamp: [0.114, -0.126, 0.0962], strip: {p: [0.165, -0.284, 0.0334], w: 0.13, h: 0.026}},
  feel: {valve: 'twist', wing: 'strut', power: 'roll', lock: 'ratchet'},
  build(B) {
    const {grip} = B;
    B.mesh('base', (k) => {
      slab(k, plateOf(0.545, 0.345, 0.03), -0.05, FACE - 0.002, C.graph, 0.006, [plateOf(0.485, 0.29, 0.016)]);
      k.box([-0.246, -0.149, 0.0], [0.246, 0.149, 0.005], C.dark, 0.001);
      heads(k, [[-0.255, 0.152], [0.255, 0.152]], FACE - 0.002, 0.006);
      for (const x of [-0.17, 0, 0.17]) k.add(cyl(0.011, 0.075, 0.002, 18), C.gun, {p: [x + 0.0375, TOP + 0.004, FACE], r: [0, 0, PI / 2]});
      // The copper of the loop.
      const run = []; for (let i = 0; i < 4; i++) { const y = 0.118 - i * 0.026, s = i % 2 ? -1 : 1; run.push([-0.2 * s, y, 0.017], [0.2 * s, y, 0.017]); if (i < 3) run.push([0.218 * s, y - 0.013, 0.017]); }
      k.add(tube(run, 0.0085, 150, 10), C.copper);
      k.add(tube([[-0.2, 0.04, 0.017], [-0.222, 0.02, 0.02], [-0.222, -0.05, 0.02], [-0.205, -0.15, 0.018], [-0.205, -0.225, 0.018]], 0.0095, 50, 12), C.copper);
      k.add(tube([[0.02, -0.075, 0.03], [0.05, -0.075, 0.03]], 0.0095, 4, 12), C.copper); k.add(tube([[0.17, -0.075, 0.03], [0.2, -0.075, 0.028], [0.207, -0.1, 0.02], [0.205, -0.16, 0.018], [0.205, -0.225, 0.018]], 0.0095, 40, 12), C.copper);
      // The pump: a round body with a spiral casing.
      k.z([[0, 0], [0.05, 0], [0.054, 0.004], [0.054, 0.026], [0.048, 0.033], [0.022, 0.036], [0.022, 0.044], [0, 0.044]], C.white, 0.005, [-0.055, -0.078], 40); k.add(tube([[-0.055, -0.028, 0.022], [-0.02, -0.03, 0.024], [0.0, -0.055, 0.03], [0.02, -0.075, 0.03]], 0.0095, 26, 12), C.copper);
      heads(k, [[-0.055 + 0.036, -0.078 + 0.026], [-0.055 - 0.036, -0.078 - 0.026], [-0.055 + 0.026, -0.078 - 0.036], [-0.055 - 0.026, -0.078 + 0.036]], 0.036, 0.0045);
      // The seats: a cradle for the filter, clips for the fuse.
      for (const x of [-0.175, -0.045]) k.box([x - 0.008, 0.012, 0.004], [x + 0.008, 0.064, 0.02], C.steel, 0.002);
      k.box([0.1, 0.022, 0.004], [0.176, 0.098, 0.014], C.graph, 0.003);
      // The lower block with the valves and the glass.
      slab(k, plateOf(0.545, 0.098, 0.02, 0, -0.225), -0.05, 0.026, C.panel, 0.005);
      for (const s of [-1, 1]) { k.z([[0, 0], [0.034, 0], [0.036, 0.003], [0.036, 0.012], [0.03, 0.017], [0.024, 0.018], [0, 0.018]], C.steel, 0.025, [s * 0.205, -0.225], 40); k.x([[0.0, 0], [0.0225, 0], [0.0225, 0.016], [0.0, 0.016]], C.steel, s < 0 ? -0.158 : 0.142, [-0.225, 0.046], 28); k.box([s * 0.163 - 0.012, -0.238, 0.024], [s * 0.163 + 0.012, -0.212, 0.05], C.steel, 0.003); }
      k.z([[0.026, 0.002], [0.028, 0], [0.036, 0], [0.038, 0.003], [0.038, 0.032], [0.035, 0.036], [0.028, 0.036], [0.026, 0.034], [0.026, 0.002]], C.graph, 0.025, [0, -0.225], 44); k.z([[0, 0], [0.027, 0], [0.027, 0.003], [0, 0.003]], C.white, 0.026, [0, -0.225], 30);
      // The panel of the probes in the well, two bores with a thin ring; the plate of the pump at the side.
      slab(k, plateOf(0.082, 0.13, 0.008, PANEL[0], PANEL[1]), 0.004, 0.026, C.graph, 0.002); heads(k, [[-0.036, 0.06], [0.036, 0.06], [-0.036, -0.06], [0.036, -0.06]].map(([x, y]) => [PANEL[0] + x, PANEL[1] + y]), 0.0258, 0.003);
      for (const [[x, y, z], b] of [[SOCKET.a, false], [SOCKET.b, true]]) {
        k.z([[0.005, 0], [0.011, 0], [0.011, 0.003], [0.0095, 0.004], [0.005, 0.004], [0.005, 0]], C.steel, 0.026, [x, y], 24); k.z([[0.0088, 0], [0.0106, 0], [0.0106, 0.0006], [0.0088, 0.0006]], b ? C.sky : C.yellow, z, [x, y], 24); k.z([[0, 0], [0.0052, 0], [0.0052, 0.0008], [0, 0.0008]], C.bore, 0.0258, [x, y], 16);
        k.mark(print(b ? 'Б' : 'А', {w: 64, h: 64, bg: '#3b4248', fg: '#e6eaed', size: 58}), 0.022, 0.022, [-0.142, y, 0.0264]);
      }
      slab(k, plateOf(0.074, 0.27, 0.016, 0.316, 0), -0.05, 0.03, C.graph, 0.005);
      k.box([0.311, -0.095, 0.0285], [0.321, 0.095, 0.031], C.bore, 0.0005); for (let i = 0; i < 7; i++) k.box([0.33, -0.0825 + i * 0.0275 - 0.001, 0.0297], [0.342, -0.0825 + i * 0.0275 + 0.001, 0.0308], i === 0 ? C.red : C.white, 0.0002);
      name(k, 'ПОМПА', 0.062, 0.018, [0.316, 0.119, 0.0312], 'z', {bg: '#2c3238', fg: '#e6eaed'});
      for (const s of [-1, 1]) k.box([s * 0.12 - 0.01, -0.318, -0.02], [s * 0.12 + 0.01, -0.262, 0.018], C.gun, 0.003);
    });
    if (!B.o.house) { // the table of causes; on a vehicle the program on the laptop knows them
      const flap = B.group(B.root, [0, -0.371, 0.018], [-0.30, 0, 0]); // low enough for its head to be read under the valves
      B.mesh('flap', (k) => slab(k, plateOf(0.418, 0.172, 0.014), -0.014, -0.001, C.graph, 0.003), flap); B.table('wide', 0.4, flap, [0, 0, 0.0006]);
    }
    grip.a = B.hand(B.root.children[0], SOCKET.a, 0.028); grip.b = B.hand(B.root.children[0], SOCKET.b, 0.028);
    // The glass: the coolant, its bubbles and the rotor.
    const pipe = B.mesh('coolant', (k) => { for (const s of [-1, 1]) k.x([[0, 0], [0.0135, 0], [0.0135, 0.109], [0, 0.109]], C.coolant, s < 0 ? -0.145 : 0.036, [-0.225, 0.046], 22); });
    const bubbles = B.mesh('bubbles', (k) => { for (let i = -3; i < 3; i++) { k.add(new THREE.SphereGeometry(0.0046, 10, 8), C.white, {p: [i * 0.048 + 0.012, -0.2145, 0.0535]}); k.add(new THREE.SphereGeometry(0.0032, 8, 6), C.white, {p: [i * 0.048 + 0.03, -0.219, 0.0585]}); } });
    const g0 = new THREE.Mesh(once('node:cooler:glass', () => new THREE.CylinderGeometry(0.0185, 0.0185, 0.29, 26, 1, true).rotateZ(PI / 2)), glass()); g0.position.set(0, -0.225, 0.046); g0.userData.noCast = true; B.root.add(g0);
    const rotorG = B.group(B.root, [0, -0.225, 0.031]);
    B.mesh('rotor', (k) => { for (let i = 0; i < 5; i++) { k.box([-0.0032, 0.004, 0], [0.0032, 0.0235, 0.016], i ? C.graph : C.orange, 0.001); const g = k.list.pop(); g.rotateZ(i / 5 * PI * 2); k.list.push(g); } k.z([[0, 0], [0.006, 0], [0.006, 0.019], [0, 0.021]], C.steel, 0, [0, 0], 18); }, rotorG);
    // The slider of the pump.
    const slider = B.mesh('slider', (k) => { k.box([-0.026, -0.0145, 0], [0.026, 0.0145, 0.016], C.graph, 0.003); k.box([-0.023, -0.012, 0.014], [0.023, 0.012, 0.042], C.red, 0.005); for (const y of [-0.005, 0, 0.005]) k.box([-0.018, y - 0.0009, 0.0415], [0.018, y + 0.0009, 0.0432], C.graph, 0.0004); }, B.root, [0.316, 0.08, 0.03]);
    grip.power = B.hand(slider, [0, 0, 0.042], 0.05);
    // The two valves: pressed, then turned; they come after the wing.
    const taps = [], valves = [-1, 1].map((s) => {
      const g = B.group(B.root, [s * 0.205, -0.225, 0.043]), m = B.mesh('valve', (k) => {
        k.z([[0, 0], [0.019, 0], [0.019, 0.013], [0.024, 0.016], [0.024, 0.026], [0.02, 0.031], [0, 0.031]], C.graph, 0, [0, 0], 32);
        k.box([-0.047, -0.0125, 0.013], [0.047, 0.0125, 0.029], C.orange, 0.005); k.box([0.02, -0.003, 0.0285], [0.043, 0.003, 0.0303], C.white, 0.0005);
      }, g);
      taps.push(B.hand(m, [B.o.house ? 0.036 : 0, 0, 0.032], 0.05)); // a hand that leads it holds the end of its lever
      return g;
    });
    // The wing.
    const wing = B.group(B.root, [0, TOP, FACE]), skin = B.mesh('wing', (k) => {
      slab(k, plateOf(0.488, 0.312, 0.024, 0, -0.158), 0.0, 0.032, C.white, 0.005, [plateOf(0.42, 0.212, 0.01, 0, -0.139)]);
      k.box([-0.212, -0.246, 0.004], [0.212, -0.032, 0.008], C.graph, 0.001);
      for (let i = 0; i < 35; i++) k.box([-0.2055 + i * 0.012, -0.243, 0.007], [-0.203 + i * 0.012, -0.035, 0.0275], C.steel, 0.0006);
      for (const y of [-0.085, -0.139, -0.193]) k.add(cyl(0.0045, 0.42, 0.001, 12), C.copper, {p: [0.21, y, 0.0165], r: [0, 0, PI / 2]});
      handle(k, [-0.07, -0.288, 0.032], [0.07, -0.288, 0.032], 0.034, 0.0095);
      name(k, 'ОХЛАЖДЕНИЕ', 0.13, 0.026, [-0.165, -0.284, 0.0328], 'z', {bg: '#e6eaed'});
      // What one sees of it from below: the return pipes.
      k.add(tube([[-0.18, -0.05, -0.004], [0.18, -0.05, -0.004], [0.2, -0.09, -0.004], [0.18, -0.13, -0.004], [-0.18, -0.13, -0.004], [-0.2, -0.17, -0.004], [-0.18, -0.21, -0.004], [0.18, -0.21, -0.004]], 0.0065, 120, 10), C.copper);
    }, wing);
    grip.steps.push(B.hand(skin, [0, -0.288, 0.066], 0.075), ...taps);
    const struts = [-1, 1].map((s) => ({s, c: B.mesh('cyl', (k) => { k.add(lathe([[0, 0], [0.0085, 0], [0.0085, 0.16], [0.0065, 0.165], [0, 0.165]], 18), C.graph); k.add(new THREE.SphereGeometry(0.01, 14, 10), C.steel); }), rod: B.mesh('rod', (k) => { k.add(cyl(0.0042, 0.2, 0.001, 14), C.steel); k.add(new THREE.SphereGeometry(0.009, 14, 10), C.steel); })}));
    const w = new THREE.Vector3(), d = new THREE.Vector3();
    // The nuts on both sides of the sensor.
    const nuts = [-1, 1].map((s, i) => {
      const g = B.group(B.root, [0.11 + s * 0.052, -0.075, 0.03]), m = B.mesh('nut', (k) => { k.add(flat(new THREE.CylinderGeometry(0.0215, 0.0215, 0.02, 6)), C.orange, {r: [0, 0, PI / 2]}); k.x([[0.0, 0], [0.0165, 0], [0.0165, 0.027], [0, 0.027]], C.brass, -0.0135, [0, 0], 24); }, g);
      grip.locks.push(B.hand(m, [0, 0, 0.024], 0.028));
      return {g, x: 0.11 + s * 0.052, s, i};
    });
    B.unit('filter', (k, bad) => {
      // A pleated cartridge; clogged, it is brown and swollen.
      const p = [[0, 0]]; for (let i = 0; i < 11; i++) p.push([bad ? 0.0265 : 0.0245, 0.022 + i * 0.0098], [bad ? 0.0235 : 0.0195, 0.0268 + i * 0.0098]);
      k.x([[0, 0], [0.027, 0], [0.028, 0.002], [0.028, 0.02], [0.027, 0.022], [0, 0.022]], C.yellow, -0.075, [0, 0], 30); k.x([[0, 0], [0.027, 0], [0.028, 0.002], [0.028, 0.02], [0.027, 0.022], [0, 0.022]], C.yellow, 0.053, [0, 0], 30);
      k.x(p.concat([[0, 0.13]]), bad ? C.sludge : C.clay, -0.075, [0, 0], 30);
      if (bad) for (let i = 0; i < 9; i++) k.add(new THREE.SphereGeometry(0.007 + (i % 3) * 0.002, 9, 7), C.oil, {p: [-0.045 + (i * 37 % 91) / 1000, -0.012 + (i * 23 % 26) / 1000, 0.021], s: [1.5, 1, 0.5]});
      k.add(tube([[-0.03, 0, 0.024], [-0.03, 0, 0.038], [0, 0, 0.044], [0.03, 0, 0.038], [0.03, 0, 0.024]], 0.0045, 24, 10), C.orange);
    }, B.root, [-0.11, 0.036, 0.031], [0, 0.02, 0.15], {grab: [0, 0, 0.042], lie: [-0.3, 0.25, 0], big: 0.06});
    B.unit('sensor', (k, bad) => {
      k.box([-0.037, -0.021, -0.021], [0.037, 0.021, 0.019], bad ? C.ash : C.sky, 0.006); k.z([[0, 0], [0.0145, 0], [0.0145, 0.007], [0.0125, 0.009], [0, 0.009]], C.graph, 0.018, [-0.012, 0], 26); k.z([[0, 0], [0.0095, 0], [0.006, 0.0035], [0, 0.0045]], bad ? C.red_on : C.on, 0.0265, [-0.012, 0], 20);
      k.add(tube([[0.02, 0.006, 0.014], [0.022, 0.024, 0.024], [0.034, 0.042, 0.014], [0.05, 0.05, -0.008]], 0.0042, 20, 8), bad ? C.soot : C.graph);
      if (bad) { k.box([0.005, -0.0225, -0.002], [0.034, -0.004, 0.0205], C.soot, 0.002); k.box([0.012, -0.0145, 0.0195], [0.03, -0.0125, 0.0212], C.ember, 0.0004); }
    }, B.root, [0.11, -0.075, 0.032], [0, 0.03, 0.14], {grab: [0, 0, 0.022], lie: [-0.4, 0.35, 0], big: 0.05});
    B.unit('fuse', (k, bad) => {
      // A round cartridge with a wing to turn it by.
      k.z([[0, 0], [0.027, 0], [0.029, 0.002], [0.029, 0.012], [0.026, 0.015], [0, 0.015]], bad ? C.soot : C.lens, 0, [0, 0], 34); k.z([[0.0215, 0], [0.0225, 0.0015], [0.0245, 0.0015], [0.0255, 0]], C.steel, 0.0148, [0, 0], 30);
      k.box([-0.017, -0.004, 0.0145], [0.017, 0.004, 0.03], bad ? C.ash : C.red, 0.0025);
      if (bad) k.box([-0.021, 0.0085, 0.0142], [0.004, 0.011, 0.0162], C.ember, 0.0004);
    }, B.root, [0.138, 0.06, 0.014], [0, 0.02, 0.13], {grab: [0, 0, 0.028], lie: [-0.35, 0.2, 0]});
    let turn = 0, flow = 0, was = 0;
    return {
      pose(S) {
        const [wk, v0, v1] = S.k, h = S.hurt, ang = 104 * DEG * wk + h * 0.055;
        valves.forEach((g, i) => { const k = i ? v1 : v0, press = Math.sin(PI * clamp(k * 1.25)) * 0.9; g.position.z = 0.043 - 0.0095 * press; g.rotation.z = PI / 2 * part(k, 0.25, 1); });
        wing.rotation.x = -ang; wing.rotation.z = h * 0.03; wing.position.y = TOP - h * 0.006;
        for (const q of struts) {
          w.set(q.s * WING[0], WING[1], WING[2]).applyEuler(wing.rotation).add(wing.position); d.set(w.x - q.s * A[0], w.y - A[1], w.z - A[2]).normalize();
          q.c.position.set(q.s * A[0], A[1], A[2]); q.c.quaternion.setFromUnitVectors(UP, d); q.rod.position.copy(w); q.rod.quaternion.setFromUnitVectors(UP, d.negate());
        }
        slider.position.y = lerp(-0.08, 0.08, S.on);
        nuts.forEach((n) => { const k = S.l[n.i] ?? 0; n.g.rotation.x = -k * 280 * DEG; n.g.position.x = n.x + n.s * 0.021 * part(k, 0.3, 1); });
        // The coolant runs as strong as the loop is well.
        const want = S.on * (1 - Math.max(v0, v1)) * (S.flow ?? 1), dt = clamp(S.t - was, 0, 0.1); was = S.t;
        flow += (want - flow) * Math.min(1, dt * 3); turn += dt * flow * 9;
        rotorG.rotation.z = -turn; bubbles.position.x = (turn * 0.022) % 0.048;
        pipe.visible = true;
      },
      smoke: [0.08, 0.14, 0.1], spark: [0.2, -0.2, 0.06],
    };
  },
};
