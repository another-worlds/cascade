// The control unit: a drum in the hood. Its handle is lifted and turned, then
// a motor drives the drum up out of its well (this one needs the power). Cards
// stand in it like petals, their edges lit; the drum is turned by notches till
// the dead one faces the person, and it is drawn out by its tab. The red
// mushroom on the plinth is the power, pressed it stays down. Over it a small
// window shows what the unit does: a dot runs along the bars; dark, snow or a
// picture that stands still is not well. The two sockets are on the crown of
// the drum, in its well while it is shut.
import {THREE, C, DEG, PI, slab, plateOf, port, is, name, lathe, cyl, tube, pull, print, geo, part, line, lerp, clamp} from './common.mjs';

const UP = 0.225, NOTCH = 36 * DEG, WELL = -0.165, DESK = 0.165, SLOPE = 38 * DEG;
/** A card on its edge along +z from the drum's core. */
function card(k, {bad = false, tab = false, n = 0} = {}) {
  k.box([-0.0035, 0.014, 0.046], [0.0035, 0.142, 0.104], bad ? C.ash : C.pcb, 0.0015);
  k.box([-0.005, 0.016, 0.1015], [0.005, 0.14, 0.107], bad ? C.soot : C.graph, 0.0015);
  if (!bad) k.box([-0.0018, 0.022, 0.1065], [0.0018, 0.134, 0.1083], tab ? C.lens : C.cyan, 0.0004);
  for (let i = 0; i < 4; i++) k.box([0.003, 0.028 + i * 0.027, 0.056 + ((i + n) % 3) * 0.009], [0.0075, 0.045 + i * 0.027, 0.076 + ((i + n) % 3) * 0.007], bad && i === 2 ? C.bore : i % 2 ? C.graph : C.steel, 0.0008);
  for (let i = 0; i < 3; i++) k.box([-0.0068, 0.03 + i * 0.034, 0.058], [-0.003, 0.05 + i * 0.034, 0.09], C.graph, 0.0008);
  if (bad) { k.add(new THREE.SphereGeometry(0.014, 14, 10), C.soot, {p: [0, 0.092, 0.084], s: [0.5, 1.2, 1]}); k.box([0.0072, 0.083, 0.07], [0.0085, 0.0865, 0.092], C.ember, 0.0004); k.box([-0.0056, 0.075, 0.106], [0.0056, 0.108, 0.1083], C.bore, 0.001); }
  if (tab) { k.box([-0.0075, 0.064, 0.106], [0.0075, 0.092, 0.127], bad ? C.ash : C.orange, 0.003); }
}
export default {
  id: 'computer', eye: [0.0, 0.72, 0.98], look: [0.0, 0.07, 0.03], size: 0.26, flat: true,
  tape: {w: 0.18, d: 0.07, at: [WELL, 0, 0]},
  feel: {handle: 'twist', drum: 'servo', power: 'snap', lock: 'ratchet'},
  build(B) {
    const {grip} = B;
    const well = B.group(B.root, [WELL, 0, 0]), desk = B.group(B.root, [DESK, 0, 0]);
    B.mesh('base', (k) => {
      k.add(lathe([[0.128, -0.05], [0.174, -0.05], [0.174, 0.012], [0.166, 0.022], [0.146, 0.026], [0.131, 0.026], [0.128, 0.023], [0.128, -0.05]], 60), C.graph);
      k.add(lathe([[0.1285, 0.0225], [0.1305, 0.0275], [0.1375, 0.0275], [0.1395, 0.025]], 60), C.steel); k.add(lathe([[0, 0], [0.13, 0], [0.13, 0.002], [0, 0.002]], 44), C.bore, {p: [0, -0.002, 0]});
      for (let i = 0; i < 10; i++) { const a = (i + 0.5) / 10 * PI * 2; k.add(cyl(0.0058, 0.005, 0.001, 6), C.steel, {p: [0.156 * Math.cos(a), 0.0235, 0.156 * Math.sin(a)]}); }
      name(k, 'БОРТОВОЙ БЛОК', 0.17, 0.021, [0, 0.0268, 0.156], 'y');
    }, well);
    // The desk beside it: its slope looks at the person.
    B.mesh('desk', (k) => k.add(pull([[-0.11, -0.06], [0.165, -0.06], [0.165, 0.004], [0.157, 0.012], [-0.072, 0.012 + 0.229 * Math.tan(SLOPE)], [-0.11, 0.012 + 0.229 * Math.tan(SLOPE)]], 0.246, 0.005), C.graph, {r: [0, -PI / 2, 0]}), desk);
    const top = B.group(desk, [0, 0.012 + 0.1145 * Math.tan(SLOPE) + 0.001, 0.0425], [-(PI / 2 - SLOPE), 0, 0]);
    const plate = B.mesh('top', (k) => {
      slab(k, plateOf(0.23, 0.282, 0.014), 0, 0.003, C.panel, 0.001);
      k.z([[0, 0], [0.034, 0], [0.034, 0.003], [0, 0.003]], C.yellow, 0.002, [0.07, -0.1], 40); k.z([[0.017, 0], [0.024, 0], [0.024, 0.011], [0.017, 0.011]], C.graph, 0.004, [0.07, -0.1], 32);
      k.mark(print('СТОП', {w: 100, h: 40, bg: '#cdd4d9', fg: '#b3261a', size: 40}), 0.09, 0.036, [-0.03, -0.1, 0.0034]);
    }, top);
    // The window: its frame, the bars, the dot that runs, the snow.
    B.mesh('window', (k) => { slab(k, plateOf(0.19, 0.088, 0.01, 0, 0.078), 0.002, 0.009, C.graph, 0.002, [plateOf(0.166, 0.064, 0.004, 0, 0.078)]); k.box([-0.084, 0.045, 0.002], [0.084, 0.111, 0.0042], C.bore, 0.0003); }, top);
    const bars = B.mesh('bars', (k) => { for (let i = 0; i < 9; i++) k.box([-0.072 + i * 0.0165, 0.053, 0.0042], [-0.062 + i * 0.0165, 0.061 + [18, 30, 12, 38, 24, 34, 16, 28, 20][i] / 1000, 0.005], C.cyan, 0.0003); }, top);
    const run = B.mesh('run', (k) => k.box([-0.004, 0.0985, 0.0042], [0.004, 0.1065, 0.0052], C.lamp, 0.0004), top);
    const snow = [0, 1].map((q) => B.mesh(`snow${q}`, (k) => { for (let i = 0; i < 46; i++) { const x = -0.079 + ((i * 53 + q * 31) % 79) * 0.002, y = 0.048 + ((i * 37 + q * 17) % 29) * 0.0021; k.box([x, y, 0.0042], [x + 0.003 + (i % 3) * 0.002, y + 0.0016, 0.005], i % 4 ? C.white : C.cyan, 0.0002); } }, top));
    const mush = B.group(top, [0.07, -0.1, 0.004]), red = B.mesh('mush', (k) => k.z([[0, 0], [0.0155, 0], [0.0155, 0.017], [0.026, 0.021], [0.030, 0.027], [0.0285, 0.035], [0.019, 0.041], [0, 0.0435]], C.red, 0, [0, 0], 36), mush);
    grip.power = B.hand(red, [0, 0, 0.044], 0.05);
    // The drum: the core and its crown stand, the cards turn.
    const lift = B.group(well);
    B.mesh('core', (k) => {
      k.add(cyl(0.044, 0.15, 0.002, 34), C.gun); k.add(lathe([[0, -0.01], [0.106, -0.01], [0.112, -0.006], [0.112, 0.004], [0.108, 0.008], [0, 0.008]], 56), C.steel);
      k.add(lathe([[0, 0.147], [0.11, 0.147], [0.113, 0.150], [0.113, 0.222], [0.110, 0.225], [0, 0.225]], 56), C.white); k.add(lathe([[0.1132, 0.151], [0.1145, 0.153], [0.1145, 0.157], [0.1132, 0.159]], 56), C.graph);
      for (const [a, b] of [[-22, false], [22, true]]) { const c = new k.constructor(); port(c, 0, 0.176, 0.1132, b, [0, 0.028]); c.all({r: [0, a * DEG, 0]}); k.take(c); }
      // Seats at the sides of the crown.
      for (const a of [-62, 62]) { const c = new k.constructor(); c.box([-0.026, 0.163, 0.106], [0.026, 0.215, 0.1155], C.graph, 0.002); c.box([-0.016, 0.172, 0.115], [0.016, 0.206, 0.1165], C.bore, 0.0005); c.all({r: [0, a * DEG, 0]}); k.take(c); }
    }, lift);
    const at = (a, y, z) => [Math.sin(a * DEG) * z, y, Math.cos(a * DEG) * z];
    for (const [id, a] of [['a', -22], ['b', 22]]) { grip[id] = B.hand(lift.children[0], at(a, 0.176, 0.1172), 0.028); grip[id].n = at(a, 0, 1); }
    const ring = B.group(lift), cards = B.mesh('cards', (k) => {
      for (let i = 0; i < 10; i++) { if (i === 7) continue; const c = new k.constructor(); card(c, {n: i}); c.all({r: [0, i * NOTCH, 0]}); k.take(c); }
      k.add(lathe([[0.046, 0.008], [0.11, 0.008], [0.11, 0.0125], [0.046, 0.0125]], 50), C.graph);
      for (let i = 0; i < 40; i++) { const c = new k.constructor(); c.box([-0.0028, 0.0085, 0.1085], [0.0028, 0.0125, 0.1135], C.orange, 0.0008); c.all({r: [0, i / 40 * PI * 2, 0]}); k.take(c); }
    }, ring);
    for (let i = 0; i < 3; i++) { const a = -20 * DEG - i * NOTCH; grip.locks.push(B.hand(cards, [Math.sin(a) * 0.112, 0.06, Math.cos(a) * 0.112], 0.055)); }
    // The lid with its handle: it is what one takes the drum by.
    const lid = B.group(lift, [0, 0.225, 0]);
    B.mesh('lid', (k) => {
      k.add(lathe([[0, 0], [0.122, 0], [0.126, 0.004], [0.126, 0.013], [0.121, 0.019], [0.058, 0.0195], [0.054, 0.013], [0, 0.013]], 60), C.white);
      k.add(lathe([[0.1262, 0.0055], [0.1272, 0.0065], [0.1272, 0.0105], [0.1262, 0.0115]], 60), C.cyan);
      k.box([-0.0905, 0.012, -0.0205], [0.0905, 0.0205, 0.0205], C.graph, 0.004); k.mark(print('↥', {w: 72, h: 72, bg: '#e6eaed', fg: '#b4500f', size: 66}), 0.03, 0.03, [0, 0.0203, 0.082], 'y');
    }, lid);
    const teeG = B.group(lid, [0, 0.0135, 0]), tee = B.mesh('tee', (k) => {
      k.add(cyl(0.0135, 0.05, 0.002, 24), C.steel, {p: [0, -0.042, 0]}); k.box([-0.079, 0.004, -0.0135], [0.079, 0.026, 0.0135], C.orange, 0.006); for (const s of [-1, 1]) k.box([s * 0.05 - 0.02, 0.0245, -0.0045], [s * 0.05 + 0.02, 0.0272, 0.0045], C.graph, 0.001);
    }, teeG);
    grip.steps.push(B.hand(tee, [0.05, 0.026, 0], 0.07), B.hand(tee, [0, 0.026, 0], 0.09));
    const seat = (a) => ({r: [0, a * DEG, 0]});
    B.unit('fuse', (k, bad) => {
      // A thin card fuse with two feet.
      k.box([-0.014, -0.016, 0], [0.014, 0.016, 0.013], bad ? C.soot : C.lens, 0.003); k.box([-0.0095, -0.009, 0.0125], [0.0095, 0.009, 0.0142], bad ? C.bore : C.clay, 0.0005);
      if (bad) k.box([-0.008, -0.0012, 0.014], [0.003, 0.0012, 0.0155], C.ember, 0.0003);
      k.box([-0.0045, -0.013, 0.013], [0.0045, 0.013, 0.03], bad ? C.ash : C.red, 0.0025);
    }, lift, at(-62, 0.189, 0.1165), [Math.sin(-62 * DEG) * 0.1, 0, Math.cos(-62 * DEG) * 0.1], {...seat(-62), grab: [0, 0, 0.028], lie: [-0.4, 0.3, 0]});
    B.unit('contact', (k, bad) => {
      // The plug of the bus: a wide flat head, a ribbon back into the crown.
      k.box([-0.0245, -0.0155, 0], [0.0245, 0.0155, 0.022], bad ? C.ash : C.sky, 0.0035); for (let i = 0; i < 7; i++) k.box([-0.0195 + i * 0.0056, -0.0125, 0.0212], [-0.0165 + i * 0.0056, 0.0125, 0.0232], bad ? C.soot : C.brass, 0.0004);
      k.add(tube([[0, 0.012, 0.01], [0, 0.026, 0.014], [0, 0.036, 0.0], [0, 0.036, -0.022]], 0.007, 16, 8), bad ? C.soot : C.graph);
      if (bad) k.box([-0.02, -0.012, 0.0225], [0.0, -0.0085, 0.0242], C.ember, 0.0004);
    }, lift, at(62, 0.189, 0.1165), [Math.sin(62 * DEG) * 0.1, 0, Math.cos(62 * DEG) * 0.1], {...seat(62), grab: [0, 0, 0.022], lie: [-0.4, -0.35, 0]});
    const slot = B.group(ring, null, [0, -3 * NOTCH, 0]);
    B.unit('board', (k, bad) => card(k, {bad, tab: true}), slot, [0, 0, 0], [0, 0, 0.14], {grab: [0, 0.078, 0.122], lie: [-1.1, 0.9, 0], big: 0.08});
    return {
      pose(S) {
        const [hk, dk] = S.k, h = S.hurt, l = (S.l[0] ?? 0) + (S.l[1] ?? 0) + (S.l[2] ?? 0);
        teeG.position.y = 0.0135 + 0.03 * part(hk, 0.02, 0.4) - 0.001; teeG.rotation.y = -PI / 2 * part(hk, 0.4, 1);
        lift.position.y = lerp(-0.2255, UP - 0.2125, dk) + 0.0245 * 0 + h * 0.006; lift.rotation.z = h * 0.075; lift.rotation.x = h * 0.05;
        ring.rotation.y = l * NOTCH;
        mush.position.z = 0.004 - 0.010 * (1 - S.on); mush.rotation.z = 0.7 * (1 - S.on);
        const deep = dk > 0.02, on = S.on > 0.5, dead = is(S.flow, 0), ill = is(S.flow, 0.22); ring.visible = deep;
        bars.visible = run.visible = on && !dead && !ill; run.position.x = is(S.flow, 2) ? 0.021 : -0.068 + (S.t * 0.11) % 0.136;
        snow.forEach((m, i) => { m.visible = on && ill && Math.floor(S.t * 14) % 2 === i; m.position.y = ill ? 0.0021 * (Math.floor(S.t * 7) % 3 - 1) : 0; });
      },
      strip: {on: plate, p: [0, 0.006, 0.0036], w: 0.16, h: 0.032}, smoke: [WELL, 0.06, 0.05], spark: [WELL + 0.12, 0.04, 0.06],
    };
  },
};
