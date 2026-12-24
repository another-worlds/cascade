// The drive block: a round breech in a heavy housing. A knife switch at its
// left is the power; the long arm turns the breech out of its threads, the
// block is drawn and swings aside on its hinge; in the chamber the switch
// stands between three jaws. A round gauge shows how the block pulls: its
// needle lies, shakes or stands in the red. Under it a hinged flap covers the
// two sockets.
import {THREE, C, DEG, PI, is, flicker, tube, once, glass, part, lerp, clamp} from './common.mjs';
import * as LOOK from '../diag-look/motor.mjs';

const {BX, BY, D, FLAP, DIAL} = LOOK;
/** The needle when it lies, stands well, stands in the red, radians from the vertical. */
const LIES = 1.95, WELL = 0.1, RED = -1.72;
export default {
  id: 'motor', eye: [-0.05, 0.38, 1.12], look: [-0.07, -0.02, 0.08], size: 0.27,
  tape: {w: 0.36, d: 0.165},
  feel: {flap: 'snap', breech: 'twist', block: 'roll', power: 'snap', lock: 'twist'},
  build(B) {
    const {grip} = B;
    B.mesh('housing', LOOK.housing);
    const base = B.root.children[0];
    grip.a = B.hand(base, [FLAP[0] - 0.056, FLAP[1], D + 0.007], 0.028); grip.b = B.hand(base, [FLAP[0] + 0.03, FLAP[1], D + 0.007], 0.028);
    // The gauge.
    B.mesh('gauge', LOOK.gauge, B.root, [...DIAL, 0]);
    const needle = B.group(B.root, [...DIAL, D + 0.0122]); B.mesh('needle', LOOK.needle, needle);
    const pane = new THREE.Mesh(once('node:motor:pane', () => new THREE.CircleGeometry(0.0455, 32)), glass()); pane.position.set(...DIAL, D + 0.0165); pane.userData.noCast = true; B.root.add(pane);
    // The flap on its hinge below.
    const flapG = B.group(B.root, [FLAP[0], FLAP[1] - 0.066, D + 0.0105]), flap = B.mesh('flap', LOOK.flap, flapG);
    grip.steps.push(B.hand(flap, [0, 0.122, 0.016], 0.05));
    // The knife switch: two copper blades and a red grip, on a hinge below.
    const knife = B.group(B.root, [-0.332, -0.045, 0.047]), blade = B.mesh('knife', LOOK.knife, knife);
    grip.power = B.hand(blade, [0, 0.18, 0], 0.05);
    // The breech block: it turns in its ring, the ring hangs on the hinge.
    const arm = B.group(B.root, [0.292, 0, D + 0.014]), drawn = B.group(arm, [BX - 0.292, 0, -D - 0.014]), turn = B.group(drawn);
    B.mesh('carrier', LOOK.carrier, drawn);
    const block = B.mesh('block', LOOK.block, turn);
    grip.steps.push(B.hand(block, [0.186, 0, D + 0.056], 0.06), B.hand(block, [0.075, 0, D + 0.045], 0.08));
    // The chamber: a fan of plates round the seat of the switch.
    B.mesh('chamber', (k) => {
      k.box([-0.052, -0.062, 0.002], [0.068, 0.036, 0.012], C.graph, 0.003);
      for (let i = 0; i < 7; i++) k.box([-0.036 + i * 0.014, -0.112, 0.004], [-0.031 + i * 0.014, -0.074, 0.05], C.gun, 0.001);
      k.box([-0.1, 0.044, 0.002], [0.02, 0.1, 0.01], C.clay, 0.002); for (const x of [-0.076, -0.012]) for (const s of [-1, 1]) k.box([x - 0.007, 0.071 + s * 0.0125 - 0.002, 0.008], [x + 0.007, 0.071 + s * 0.0125 + 0.002, 0.03], C.copper, 0.001);
      k.box([0.042, 0.052, 0.002], [0.104, 0.078, 0.014], C.graph, 0.003); for (const x of [0.058, 0.088]) k.box([x - 0.006, 0.061, 0.012], [x + 0.006, 0.069, 0.026], C.copper, 0.001);
    }, B.root, [BX, BY, 0.002]);
    // Three jaws hold the switch.
    const JAW = [[-0.052, -0.012, 0], [0.068, -0.012, PI], [0.008, 0.036, -PI / 2]];
    const jaws = JAW.map(([x, y, a]) => {
      const g = B.group(B.root, [BX + x, y, 0.014], [0, 0, a]), m = B.mesh('jaw', (k) => { k.box([-0.012, -0.013, 0.0], [0.004, 0.013, 0.03], C.steel, 0.003); k.box([-0.006, -0.0105, 0.026], [0.02, 0.0105, 0.037], C.orange, 0.003); }, g);
      grip.locks.push(B.hand(m, [0.006, 0, 0.036], 0.026));
      return {g, x: BX + x, y, a};
    });
    B.unit('fuse', (k, bad) => {
      // A glass tube with a wire in it.
      k.x([[0, 0], [0.0115, 0], [0.0115, 0.054], [0, 0.054]], bad ? C.soot : C.lens, -0.027); for (const s of [-1, 1]) k.x([[0, 0], [0.0135, 0], [0.0145, 0.003], [0.0145, 0.017], [0.0135, 0.02], [0, 0.02]], bad ? C.ash : C.brass, s < 0 ? -0.046 : 0.026);
      if (bad) { k.x([[0.0117, 0], [0.0124, 0.002], [0.0117, 0.005]], C.ember, 0.006); k.box([-0.018, 0.006, 0.008], [0.0, 0.011, 0.0125], C.bore, 0.001); }
      k.box([-0.01, -0.004, 0.0095], [0.01, 0.004, 0.033], bad ? C.soot : C.red, 0.003);
    }, B.root, [BX - 0.044, 0.071, 0.025], [0, 0, 0.13], {grab: [0, 0, 0.026], lie: [-0.4, 0.3, 0]});
    B.unit('contact', (k, bad) => {
      // A claw of copper on a rubber cable.
      k.box([-0.026, -0.014, 0], [0.026, 0.014, 0.022], bad ? C.ash : C.rubber, 0.005); for (const s of [-1, 1]) k.box([s * 0.015 - 0.0085, -0.01, 0.018], [s * 0.015 + 0.0085, 0.01, 0.036], bad ? C.soot : C.copper, 0.003);
      k.add(tube([[0, 0.006, 0.014], [0.004, 0.024, 0.026], [0.018, 0.038, 0.012], [0.03, 0.044, -0.012]], 0.0085, 18, 10), bad ? C.soot : C.cord);
      if (bad) { k.box([-0.026, -0.0105, 0.03], [-0.008, 0.004, 0.0375], C.ember, 0.001); k.box([-0.03, -0.016, 0.004], [-0.01, 0.0, 0.0235], C.soot, 0.002); }
    }, B.root, [BX + 0.073, 0.065, 0.014], [0.0, 0, 0.13], {grab: [0, 0, 0.034], lie: [-0.5, -0.4, 0]});
    B.unit('key', (k, bad) => {
      // The power switch: a finned block on a copper foot.
      k.box([-0.04, -0.035, 0], [0.04, 0.035, 0.008], C.copper, 0.002); k.box([-0.036, -0.031, 0.007], [0.036, 0.031, 0.03], bad ? C.soot : C.graph, 0.004);
      for (let i = 0; i < 6; i++) k.box([-0.033 + i * 0.012, -0.029, 0.028], [-0.0275 + i * 0.012, 0.029, bad && (i === 2 || i === 3) ? 0.036 : 0.05], bad ? C.ash : C.titan, 0.001);
      if (bad) { k.add(new THREE.SphereGeometry(0.013, 14, 10), C.bore, {p: [0.0, 0.004, 0.034], s: [1.2, 1, 0.6]}); k.add(new THREE.TorusGeometry(0.013, 0.002, 8, 22), C.ember, {p: [0, 0.004, 0.0385]}); }
      k.add(tube([[-0.017, -0.012, 0.045], [-0.017, -0.012, 0.062], [0, -0.012, 0.069], [0.017, -0.012, 0.062], [0.017, -0.012, 0.045]], 0.004, 24, 10), bad ? C.ash : C.orange);
    }, B.root, [BX + 0.008, -0.012, 0.016], [0, 0, 0.14], {grab: [0, -0.012, 0.066], lie: [-0.35, 0.3, 0], big: 0.05});
    let at = WELL, was = 0;
    return {
      pose(S) {
        const [fk, br, bl] = S.k, h = S.hurt, dt = clamp(S.t - was, 0, 0.1); was = S.t;
        flapG.rotation.x = 118 * DEG * fk + h * 0.04;
        // The needle: down without current, on its way up again and again, or too far.
        const want = S.on < 0.5 || is(S.flow, 0) ? LIES : is(S.flow, 0.22) ? (flicker(S.t * 1.7) ? 0.2 : 1.15) : is(S.flow, 2) ? RED : WELL;
        at += (want - at) * Math.min(1, dt * 11); needle.rotation.z = at;
        turn.rotation.z = lerp(-0.42 - h * 0.16, 0.72, br) + h * 0.05 * Math.sin(S.t * 9) * Math.max(0, Math.sin(S.t * 0.9));
        drawn.position.z = -D - 0.014 + part(bl, 0, 0.42) * 0.128 + h * 0.016; drawn.rotation.x = h * 0.05;
        arm.rotation.y = 84 * DEG * part(bl, 0.34, 1); // so far that its face, with the arm, stays clear of the body beside the bay
        knife.rotation.x = lerp(0, 118 * DEG, 1 - S.on);
        jaws.forEach((j, i) => { const k = S.l[i] ?? 0; j.g.position.x = j.x - Math.cos(j.a) * 0.021 * k; j.g.position.y = j.y - Math.sin(j.a) * 0.021 * k; });
      },
      strip: {on: flap, p: [0, 0.05, 0.0070], w: 0.17, h: 0.034}, smoke: [0.12, 0.16, 0.1], spark: [0.2, -0.05, 0.11],
    };
  },
};
