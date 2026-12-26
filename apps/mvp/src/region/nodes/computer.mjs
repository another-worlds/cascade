// The control unit: a drum in the hood. Its handle is lifted and turned, then
// a motor drives the drum up out of its well (this one needs the power). Cards
// stand in it like petals, their edges lit; the drum is turned by notches till
// the dead one faces the person, and it is drawn out by its tab. The red
// mushroom on the panel is the power, pressed it stays down. Over it a small
// window shows what the unit does: a dot runs along the bars; dark, snow or a
// picture that stands still is not well. The two sockets are on the crown of
// the drum, in its well while it is shut.
import {THREE, C, DEG, PI, is, lathe, tube, part, lerp} from './common.mjs';
import * as LOOK from '../diag-look/computer.mjs';

const UP = 0.225, NOTCH = 36 * DEG, WELL = -0.165, DESK = 0.165, {SLOPE} = LOOK;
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
    B.mesh('base', LOOK.base, well);
    // The panel beside it, nearly flat in the deck.
    B.mesh('desk', LOOK.desk, desk);
    const top = B.group(desk, [0, LOOK.DESK.mid + 0.0004, 0.015], [-(PI / 2 - SLOPE), 0, 0]);
    const plate = B.mesh('top', LOOK.top, top);
    // The window: its frame, the bars, the dot that runs, the snow.
    B.mesh('window', LOOK.window, top);
    const bars = B.mesh('bars', (k) => { for (let i = 0; i < 9; i++) k.box([-0.072 + i * 0.0165, 0.053, 0.0042], [-0.062 + i * 0.0165, 0.061 + [18, 30, 12, 38, 24, 34, 16, 28, 20][i] / 1000, 0.005], C.cyan, 0.0003); }, top);
    const run = B.mesh('run', (k) => k.box([-0.004, 0.0985, 0.0042], [0.004, 0.1065, 0.0052], C.lamp, 0.0004), top);
    const snow = [0, 1].map((q) => B.mesh(`snow${q}`, (k) => { for (let i = 0; i < 46; i++) { const x = -0.079 + ((i * 53 + q * 31) % 79) * 0.002, y = 0.048 + ((i * 37 + q * 17) % 29) * 0.0021; k.box([x, y, 0.0042], [x + 0.003 + (i % 3) * 0.002, y + 0.0016, 0.005], i % 4 ? C.white : C.cyan, 0.0002); } }, top));
    const mush = B.group(top, [0.07, -0.094, 0.0005]), red = B.mesh('mush', (k) => k.z([[0, 0], [0.0155, 0], [0.0155, 0.017], [0.026, 0.021], [0.030, 0.027], [0.0285, 0.035], [0.019, 0.041], [0, 0.0435]], C.red, 0, [0, 0], 36), mush);
    grip.power = B.hand(red, [0, 0, 0.044], 0.05);
    // The drum: the core and its crown stand, the cards turn.
    const lift = B.group(well);
    B.mesh('core', LOOK.core, lift);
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
    B.mesh('lid', LOOK.lid, lid);
    const teeG = B.group(lid, [0, 0.0135, 0]), tee = B.mesh('tee', LOOK.tee, teeG);
    grip.steps.push(B.hand(tee, [0.05, 0.018, 0], 0.07), B.hand(tee, [0, 0.018, 0], 0.09));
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
        mush.position.z = 0.0005 - 0.009 * (1 - S.on); mush.rotation.z = 0.7 * (1 - S.on);
        const deep = dk > 0.02, on = S.on > 0.5, dead = is(S.flow, 0), ill = is(S.flow, 0.22); ring.visible = deep;
        bars.visible = run.visible = on && !dead && !ill; run.position.x = is(S.flow, 2) ? 0.021 : -0.068 + (S.t * 0.11) % 0.136;
        snow.forEach((m, i) => { m.visible = on && ill && Math.floor(S.t * 14) % 2 === i; m.position.y = ill ? 0.0021 * (Math.floor(S.t * 7) % 3 - 1) : 0; });
      },
      strip: {on: plate, p: [0, 0.003, 0.0038], w: 0.16, h: 0.032}, smoke: [WELL, 0.06, 0.05], spark: [WELL + 0.12, 0.04, 0.06],
    };
  },
};
