// The drive block: a round breech in a heavy housing. A knife switch at its
// left is the power; the long arm turns the breech out of its threads, the
// block is drawn and swings aside on its hinge; in the chamber the switch
// stands between three jaws. A round gauge shows how the block pulls: its
// needle lies, shakes or stands in the red. Under it a hinged flap covers the
// two sockets.
import {THREE, C, DEG, PI, slab, plateOf, heads, port, is, flicker, name, lathe, cyl, tube, pull, circle, print, once, glass, part, line, lerp, clamp} from './common.mjs';

const BX = 0.115, BY = 0, R = 0.135, D = 0.092;
/** The flap over the sockets: the middle of its box; the gauge; its needle when it lies, stands well, stands in the red, radians from the vertical. */
const FLAP = [-0.155, -0.085], DIAL = [-0.155, 0.098], LIES = 1.95, WELL = 0.1, RED = -1.72;
const sector = (r0, r1, a0, a1, n = 8) => { const p = []; for (let i = 0; i <= n; i++) { const a = lerp(a0, a1, i / n); p.push([r1 * Math.cos(a), r1 * Math.sin(a)]); } for (let i = n; i >= 0; i--) { const a = lerp(a0, a1, i / n); p.push([r0 * Math.cos(a), r0 * Math.sin(a)]); } return p; };
export default {
  id: 'motor', eye: [-0.05, 0.38, 1.12], look: [-0.07, -0.02, 0.08], size: 0.27,
  tape: {w: 0.34, d: 0.165},
  feel: {flap: 'snap', breech: 'twist', block: 'roll', power: 'snap', lock: 'twist'},
  build(B) {
    const {grip} = B;
    B.mesh('housing', (k) => {
      slab(k, plateOf(0.56, 0.40, 0.055), -0.05, D, C.panel, 0.007, [circle(BX, BY, R, 48)]);
      slab(k, plateOf(0.585, 0.425, 0.06), -0.05, 0.03, C.graph, 0.006, [circle(BX, BY, R, 48)]);
      // The threads of the bore stand in four sectors; the floor is dark.
      k.z([[0, 0], [R + 0.004, 0], [R + 0.004, 0.003], [0, 0.003]], C.dark, 0.0, [BX, BY], 44);
      for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) k.add(pull(sector(R - 0.008, R + 0.002, i * PI / 2 + 0.1, i * PI / 2 + PI / 4 - 0.02), 0.007, 0.0015), C.steel, {p: [BX, BY, 0.026 + j * 0.016]});
      k.z([[R + 0.001, 0], [R + 0.016, 0], [R + 0.016, 0.005], [R + 0.012, 0.008], [R + 0.001, 0.008]], C.steel, D - 0.002, [BX, BY], 56);
      const at = []; for (let i = 0; i < 12; i++) { const a = (i + 0.5) / 12 * PI * 2; at.push([BX + (R + 0.0245) * Math.cos(a), (R + 0.0245) * Math.sin(a)]); }
      heads(k, at.filter(([x, y]) => x < 0.255 && x > -0.045), D, 0.006);
      heads(k, [[-0.258, 0.165], [-0.258, -0.165], [0.262, 0.145], [0.262, -0.145]], D, 0.0075);
      // The box of the flap: the plate of the sockets and its rim.
      { const [x, y] = FLAP; slab(k, plateOf(0.214, 0.146, 0.01, x, y), D - 0.004, D + 0.003, C.graph, 0.002); for (const s of [-1, 1]) { k.box([x + s * 0.1 - 0.003, y - 0.066, D], [x + s * 0.1 + 0.003, y + 0.066, D + 0.011], C.gun, 0.001); k.box([x - 0.1, y + s * 0.0645 - 0.003, D], [x + 0.1, y + s * 0.0645 + 0.003, D + 0.011], C.gun, 0.001); } port(k, x - 0.056, y, D + 0.003, false); port(k, x + 0.03, y, D + 0.003, true); }
      // The marks of the arm.
      name(k, 'ТЯГА', 0.076, 0.024, [0.052, 0.177, D + 0.0008]);
      k.mark(print('ЗАПЕРТО', {w: 150, h: 34, bg: '#cdd4d9', fg: '#26323a'}), 0.075, 0.017, [0.205, -0.172, D + 0.0008]);
      k.mark(print('ОТКРЫТО', {w: 150, h: 34, bg: '#cdd4d9', fg: '#b4500f'}), 0.075, 0.017, [0.205, 0.172, D + 0.0008]);
      // The hinge of the block at the right.
      k.box([0.262, -0.045, 0.02], [0.292, 0.045, D + 0.012], C.graph, 0.004); k.add(cyl(0.0105, 0.12, 0.002, 18), C.steel, {p: [0.292, -0.06, D + 0.014]});
      // The board of the knife switch.
      slab(k, plateOf(0.088, 0.31, 0.016, -0.332, 0), -0.03, 0.03, C.clay, 0.005);
      for (const y of [0.085, -0.045]) { k.box([-0.352, y - 0.015, 0.029], [-0.312, y + 0.015, 0.034], C.copper, 0.002); for (const s of [-1, 1]) k.box([-0.332 + s * 0.0075 - 0.002, y - 0.0125, 0.033], [-0.332 + s * 0.0075 + 0.002, y + 0.0125, 0.058], C.copper, 0.001); }
      heads(k, [[-0.363, 0.142], [-0.301, 0.142], [-0.363, -0.142], [-0.301, -0.142]], 0.03, 0.005);
    });
    const base = B.root.children[0];
    grip.a = B.hand(base, [FLAP[0] - 0.056, FLAP[1], D + 0.007], 0.028); grip.b = B.hand(base, [FLAP[0] + 0.03, FLAP[1], D + 0.007], 0.028);
    // The gauge.
    B.mesh('gauge', (k) => {
      k.z([[0.031, 0.004], [0.036, 0], [0.052, 0], [0.056, 0.004], [0.056, 0.02], [0.051, 0.025], [0.046, 0.024], [0.045, 0.011], [0, 0.011]], C.graph, D - 0.002, [0, 0], 48);
      k.z([[0, 0], [0.0445, 0], [0.0445, 0.0012], [0, 0.0012]], C.white, D + 0.009, [0, 0], 44);
      for (let i = 0; i < 9; i++) { const a = PI * (1.12 - i * 0.155); k.box([0.032, -0.0013, D + 0.01], [0.041, 0.0013, D + 0.0116], i > 6 ? C.red : C.graph, 0.0003); const g = k.list.pop(); g.rotateZ(a); k.list.push(g); }
      k.mark(print('ТЯГА', {w: 100, h: 36, bg: '#e6eaed', fg: '#1b2024'}), 0.034, 0.0122, [0, -0.024, D + 0.0106]);
    }, B.root, [...DIAL, 0]);
    const needle = B.group(B.root, [...DIAL, D + 0.0122]); B.mesh('needle', (k) => { k.box([-0.0016, -0.009, 0], [0.0016, 0.036, 0.0016], C.red, 0.0004); k.z([[0, 0], [0.0052, 0], [0.0052, 0.003], [0, 0.004]], C.graph, 0, [0, 0], 18); }, needle);
    const pane = new THREE.Mesh(once('node:motor:pane', () => new THREE.CircleGeometry(0.046, 32)), glass()); pane.position.set(...DIAL, D + 0.021); pane.userData.noCast = true; B.root.add(pane);
    // The flap on its hinge below.
    const flapG = B.group(B.root, [FLAP[0], FLAP[1] - 0.066, D + 0.0115]), flap = B.mesh('flap', (k) => {
      slab(k, plateOf(0.204, 0.13, 0.008, 0, 0.067), 0, 0.006, C.white, 0.002); k.add(cyl(0.005, 0.19, 0.001, 14), C.steel, {p: [0.095, 0, 0.002], r: [0, 0, PI / 2]}); k.box([-0.034, 0.114, 0.005], [0.034, 0.13, 0.016], C.orange, 0.003);
    }, flapG);
    grip.steps.push(B.hand(flap, [0, 0.122, 0.016], 0.05));
    // The knife switch: two copper blades and a red grip, on a hinge below.
    const knife = B.group(B.root, [-0.332, -0.045, 0.047]), blade = B.mesh('knife', (k) => {
      k.add(cyl(0.0052, 0.04, 0.001, 14), C.steel, {p: [0.02, 0, 0], r: [0, 0, PI / 2]});
      k.box([-0.0042, -0.006, -0.006], [0.0042, 0.142, 0.006], C.copper, 0.0015);
      k.box([-0.022, 0.146, -0.0075], [0.022, 0.16, 0.0075], C.graph, 0.003); k.box([-0.0055, 0.136, -0.0075], [0.0055, 0.15, 0.0075], C.graph, 0.002);
      k.add(lathe([[0, 0], [0.011, 0], [0.0135, 0.008], [0.0125, 0.035], [0.0155, 0.052], [0.012, 0.062], [0, 0.065]], 22), C.red, {p: [0, 0.158, 0]});
    }, knife);
    grip.power = B.hand(blade, [0, 0.19, 0], 0.05);
    // The breech block: it turns in its ring, the ring hangs on the hinge.
    const arm = B.group(B.root, [0.292, 0, D + 0.014]), drawn = B.group(arm, [BX - 0.292, 0, -D - 0.014]), turn = B.group(drawn);
    B.mesh('carrier', (k) => { k.box([0.112, -0.03, D + 0.004], [0.182, 0.03, D + 0.018], C.graph, 0.004); k.z([[0.107, 0], [0.12, 0], [0.12, 0.012], [0.107, 0.012]], C.graph, D + 0.006, [0, 0], 48); }, drawn);
    const block = B.mesh('block', (k) => {
      k.z([[0, 0], [0.104, 0], [0.108, 0.004], [0.108, D - 0.016], [0.108, D + 0.004]], C.steel, 0.012, [0, 0], 48);
      for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) k.add(pull(sector(0.106, R - 0.0025, i * PI / 2 + 0.12 + PI / 4 + 0.63, i * PI / 2 + PI / 2 + 0.55), 0.007, 0.0015), C.titan, {p: [0, 0, 0.026 + j * 0.016]});
      k.z([[0, 0.0], [R - 0.003, 0.0], [R - 0.003, 0.010], [R - 0.010, 0.017], [0.075, 0.019], [0.068, 0.012], [0, 0.012]], C.white, D + 0.004, [0, 0], 56);
      // The arm with its knob.
      k.box([-0.045, -0.0165, D + 0.016], [0.128, 0.0165, D + 0.036], C.orange, 0.006); k.add(tube([[0.115, 0, D + 0.027], [0.15, 0, D + 0.034], [0.178, 0, D + 0.05]], 0.0125, 14, 16), C.orange); k.add(new THREE.SphereGeometry(0.023, 24, 16), C.graph, {p: [0.186, 0, D + 0.056]});
      k.z([[0, 0], [0.034, 0], [0.034, 0.008], [0.029, 0.013], [0, 0.013]], C.gun, D + 0.034, [0, 0], 34); k.z([[0, 0], [0.012, 0], [0.012, 0.007], [0, 0.007]], C.steel, D + 0.045, [0, 0], 6);
      // The inner side: brass contacts and a mark.
      for (let i = 0; i < 3; i++) { const a = i / 3 * PI * 2 + 0.6; k.add(cyl(0.013, 0.016, 0.002, 18), C.brass, {p: [0.058 * Math.cos(a), 0.058 * Math.sin(a), 0.014], r: [-PI / 2, 0, 0]}); }
      k.add(lathe([[0.075, 0], [0.09, 0], [0.09, 0.003], [0.075, 0.003]], 40), C.copper, {p: [0, 0, 0.013], r: [-PI / 2, 0, 0]});
    }, turn);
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
        arm.rotation.y = 118 * DEG * part(bl, 0.34, 1);
        knife.rotation.x = lerp(0, 118 * DEG, 1 - S.on);
        jaws.forEach((j, i) => { const k = S.l[i] ?? 0; j.g.position.x = j.x - Math.cos(j.a) * 0.021 * k; j.g.position.y = j.y - Math.sin(j.a) * 0.021 * k; });
      },
      strip: {on: flap, p: [0, 0.05, 0.0066], w: 0.17, h: 0.034}, smoke: [0.12, 0.16, 0.1], spark: [0.2, -0.05, 0.11],
    };
  },
};
