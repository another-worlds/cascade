// The drive in a wheel: a hub under a round cap. A quarter turn frees the cap,
// it swings aside on its arm and shows its inner side: the two sockets and the
// fuse. Behind it is an iris of ten petals that a ring with a lug opens; deeper
// the copper of the stator and the ring with three notches that holds the
// bearing. The red key beside the hub is the power: turned and drawn. The rim
// of the cap tells its trouble to the eyes: clean, sooted or wet with grease.
import {THREE, C, DEG, PI, slab, plateOf, heads, port, is, name, cyl, ring, tube, pull, circle, print, part, line, lerp, clamp} from './common.mjs';

const N = 10, RP = 0.13, R0 = 0.105, R1 = 0.153, SHUT = 2 * Math.asin(R0 / (2 * RP));
/** One petal: an arc of the open ring; it closes round its own pin. */
function petal(k, i) {
  const pts = [], a1 = 122 * DEG;
  for (let j = 0; j <= 14; j++) { const a = -8 * DEG + (a1 + 8 * DEG) * j / 14; pts.push([R1 * Math.cos(a) - RP, R1 * Math.sin(a)]); }
  for (let j = 14; j >= 0; j--) { const a = -8 * DEG + (a1 + 8 * DEG) * j / 14; pts.push([R0 * Math.cos(a) - RP, R0 * Math.sin(a)]); }
  k.add(pull(pts, 0.0016, 0.0004), i % 2 ? C.steel : C.titan);
  k.z([[0, 0], [0.005, 0], [0.005, 0.003], [0, 0.003]], C.gun, 0, [0, 0], 12);
}
export default {
  id: 'wheel', eye: [0.02, 0.4, 1.12], look: [-0.02, -0.02, 0.06], size: 0.2,
  tape: {w: 0.19, d: 0.095},
  feel: {cap: 'twist', iris: 'ratchet', power: 'twist', lock: 'ratchet'},
  build(B) {
    const {grip} = B;
    B.mesh('can', (k) => {
      // The can stands out of the wheel; its floor is dark.
      k.z([[0.158, -0.09], [0.166, -0.09], [0.166, 0.05], [0.162, 0.056], [0.158, 0.056], [0.158, -0.09]], C.graph, 0, [0, 0], 56);
      k.z([[0.166, -0.09], [0.185, -0.085], [0.185, 0.012], [0.178, 0.022], [0.166, 0.022]], C.slate, 0, [0, 0], 56);
      k.z([[0, 0], [0.159, 0], [0.159, 0.003], [0, 0.003]], C.bore, -0.05, [0, 0], 40);
      const at = []; for (let i = 0; i < 8; i++) { const a = (i + 0.5) / 8 * PI * 2; at.push([0.1755 * Math.cos(a), 0.1755 * Math.sin(a)]); }
      heads(k, at, 0.0215, 0.0062);
      // The arm of the cap at the left, the seat of the key at the right below.
      k.box([-0.206, -0.03, -0.05], [-0.162, 0.03, 0.03], C.graph, 0.005); k.add(cyl(0.0095, 0.076, 0.002, 18), C.steel, {p: [-0.196, -0.038, 0.05]});
      slab(k, plateOf(0.09, 0.075, 0.016, 0.172, -0.142), -0.06, 0.03, C.graph, 0.005);
      k.z([[0.0, 0], [0.026, 0], [0.026, 0.004], [0.02, 0.007], [0.0, 0.007]], C.steel, 0.028, [0.172, -0.142], 26);
      k.box([0.169, -0.156, 0.034], [0.175, -0.128, 0.036], C.bore, 0.0005);
    });
    // Copper of the stator round the bearing.
    B.mesh('stator', (k) => {
      for (let i = 0; i < 12; i++) {
        const a = (i + 0.5) / 12 * PI * 2;
        if (Math.abs(a - PI / 2) < 0.5) continue; // the place of the plug
        const c = Math.cos(a), s = Math.sin(a);
        k.add(ring(0.006, 0.0168, 0.022, 0.004, 18), C.copper, {p: [0.0885 * c, 0.0885 * s, -0.036], r: [PI / 2, 0, 0], s: [1, 1, 1]});
        k.add(cyl(0.006, 0.026, 0.001, 12), C.steel, {p: [0.0885 * c, 0.0885 * s, -0.036], r: [PI / 2, 0, 0]});
      }
      k.z([[0.056, 0], [0.069, 0], [0.069, 0.014], [0.066, 0.017], [0.056, 0.017]], C.gun, -0.045, [0, 0], 44);
      k.z([[0, 0], [0.066, 0], [0.066, 0.004], [0, 0.004]], C.dark, -0.046, [0, 0], 30);
      k.z([[0, 0], [0.014, 0], [0.014, 0.05], [0.011, 0.053], [0, 0.053]], C.steel, -0.044, [0, 0], 24);
      k.box([-0.036, 0.068, -0.047], [0.036, 0.112, -0.036], C.graph, 0.003);
      for (const x of [-0.018, 0, 0.018]) k.box([x - 0.004, 0.08, -0.037], [x + 0.004, 0.096, -0.026], C.copper, 0.001);
    });
    // The ring of three notches.
    const lockG = B.group(B.root, [0, 0, -0.030]);
    const lockM = B.mesh('lock', (k) => {
      k.z([[0.0415, 0.003], [0.0445, 0], [0.060, 0], [0.063, 0.003], [0.063, 0.010], [0.060, 0.013], [0.0445, 0.013], [0.0415, 0.010], [0.0415, 0.003]], C.steel, 0, [0, 0], 48);
      for (let i = 0; i < 3; i++) { const a = PI / 2 + i / 3 * PI * 2 + 0.5; k.box([-0.0105, 0.04, 0.011], [0.0105, 0.07, 0.021], C.orange, 0.003); const g = k.list.pop(); g.rotateZ(a - PI / 2); k.list.push(g); }
      for (let i = 0; i < 24; i++) { const a = i / 24 * PI * 2; k.box([-0.0011, 0.055, 0.0125], [0.0011, 0.0605, 0.0142], C.graph, 0.0004); const g = k.list.pop(); g.rotateZ(a); k.list.push(g); }
    }, lockG);
    for (let i = 0; i < 3; i++) grip.locks.push(B.hand(lockM, [0.056 * Math.cos(PI / 2 + 0.5 + 4 * PI / 3), 0.056 * Math.sin(PI / 2 + 0.5 + 4 * PI / 3), 0.02], 0.04));
    // The iris and its ring.
    const petals = [];
    for (let i = 0; i < N; i++) { const a = i / N * PI * 2, g = B.group(B.root, [RP * Math.cos(a), RP * Math.sin(a), 0.004 + i * 0.0011]); g.userData.a = a; B.mesh(`petal${i % 2}`, (k) => petal(k, i), g); petals.push(g); }
    const irisG = B.group(B.root, [0, 0, 0.022]);
    const irisM = B.mesh('iris', (k) => {
      k.z([[0.119, 0.002], [0.122, 0], [0.153, 0], [0.156, 0.003], [0.156, 0.009], [0.153, 0.012], [0.122, 0.012], [0.119, 0.010], [0.119, 0.002]], C.gun, 0, [0, 0], 60);
      for (let i = 0; i < 40; i++) { const a = i / 40 * PI * 2; k.box([0.147, -0.0022, 0.0105], [0.1545, 0.0022, 0.0132], C.steel, 0.0005); const g = k.list.pop(); g.rotateZ(a); k.list.push(g); }
      k.add(tube([[0.132, 0, 0.009], [0.132, 0, 0.026], [0.132, 0, 0.036]], 0.0105, 6, 16), C.orange); k.add(new THREE.SphereGeometry(0.0135, 18, 12), C.orange, {p: [0.132, 0, 0.038]});
    }, irisG);
    // The cap: its cross bar outside, the sockets and the fuse inside.
    const arm = B.group(B.root, [-0.196, 0, 0.05]), hang = B.group(arm, [0.196, 0, 0]), disc = B.group(hang);
    const cap = B.mesh('cap', (k) => {
      k.z([[0, 0.012], [0.148, 0.012], [0.157, 0.008], [0.157, 0.026], [0.150, 0.034], [0.108, 0.036], [0.099, 0.023], [0, 0.021]], C.white, 0, [0, 0], 60);
      for (let i = 0; i < 4; i++) { const a = (i + 0.5) * PI / 2; k.box([0.146, -0.016, -0.004], [0.158, 0.016, 0.016], C.steel, 0.002); const g = k.list.pop(); g.rotateZ(a); k.list.push(g); }
      k.box([-0.103, -0.0155, 0.022], [0.103, 0.0155, 0.043], C.orange, 0.006); for (const s of [-1, 1]) k.box([s * 0.075 - 0.02, -0.0185, 0.02], [s * 0.075 + 0.02, 0.0185, 0.0395], C.graph, 0.004);
      k.z([[0, 0], [0.024, 0], [0.024, 0.006], [0.02, 0.009], [0, 0.009]], C.graph, 0.0385, [0, 0], 30);
      k.mark(print('↺', {w: 72, h: 72, bg: '#2c3238', fg: '#ffb066', size: 70}), 0.03, 0.03, [0, 0, 0.0482]);
      name(k, 'ПРИВОД', 0.09, 0.02, [0, 0.0625, 0.0238], 'z', {bg: '#e6eaed'});
    }, disc);
    // What comes out from under the rim: soot in tongues, grease that runs down.
    const soot = B.mesh('soot', (k) => {
      // Burnt paint over the plug, one smear with a ragged edge: grey, brown in it, black in the middle; the rim stays white.
      for (const [i, [paint, a0, a1, r0, r1]] of [[{c: 0xb0a79a, r: 0.9}, -8, 196, 0.1, 0.1505], [{c: 0x85796a, r: 0.92}, 14, 170, 0.108, 0.1495], [{c: 0x4e453b, r: 0.94}, 38, 146, 0.116, 0.148], [C.soot, 64, 124, 0.124, 0.146]].entries()) {
        const n = 26, mid = (r0 + r1) / 2, at = (t, r) => { const q = (a0 + (a1 - a0) * t) * DEG; return [r * Math.cos(q), r * Math.sin(q)]; }, rag = (j) => Math.sin(j * 2.3 + i) * 0.3 + Math.sin(j * 5.1 + i * 2) * 0.25, thin = (t) => Math.sin(PI * t) ** 0.6, pts = [];
        for (let j = 0; j <= n; j++) pts.push(at(j / n, mid + (r1 - mid) * thin(j / n) * (0.92 + 0.08 * rag(j))));
        for (let j = n - 1; j > 0; j--) pts.push(at(j / n, mid - (mid - r0) * thin(j / n) * (0.8 + 0.6 * rag(j))));
        k.add(pull(pts, 0.0004, 0), paint, {p: [0, 0, 0.0362 + i * 0.0004]});
      }
    }, disc);
    const grease = B.mesh('grease', (k) => {
      for (let i = 0; i < 9; i++) { const a = -PI / 2 + (i - 4) * 0.27, r = 0.158; k.add(new THREE.SphereGeometry(0.0125 + (i * 5 % 3) * 0.0025, 14, 10), C.oil, {p: [r * Math.cos(a), r * Math.sin(a), 0.026], s: [1.25, 0.85, 0.7]}); }
      for (const [x, y, l] of [[-0.05, -0.176, 0.028], [-0.008, -0.188, 0.04], [0.036, -0.18, 0.022]]) k.add(new THREE.SphereGeometry(0.0062, 12, 9), C.oil, {p: [x, y, 0.02], s: [1, l / 0.0062 / 2, 0.8]});
    }, hang);
    grip.steps.push(B.hand(cap, [0.075, 0, 0.044], 0.075), B.hand(irisM, [0.132, 0, 0.038], 0.05));
    // What is on the inner side turns with the arm, not with the cap.
    const inner = B.mesh('inner', (k) => {
      // Drawn as one sees it, then turned to look into the hub.
      const c = new k.constructor();
      c.z([[0, 0], [0.142, 0], [0.142, 0.004], [0, 0.004]], C.graph, 0.008, [0, 0], 48);
      port(c, -0.052, 0.032, 0.012, false, [0, 0.03]); port(c, 0.052, 0.032, 0.012, true, [0, 0.03]);
      c.box([-0.062, -0.082, 0.0115], [0.062, -0.032, 0.0165], C.clay, 0.003); for (const s of [-1, 1]) for (const d of [-1, 1]) c.box([s * 0.034 - 0.006, -0.057 + d * 0.0115 - 0.002, 0.015], [s * 0.034 + 0.006, -0.057 + d * 0.0115 + 0.002, 0.034], C.copper, 0.001);
      c.add(tube([[-0.052, 0.012, 0.013], [-0.052, -0.012, 0.015], [-0.034, -0.03, 0.017]], 0.0032, 14, 8), C.yellow); c.add(tube([[0.052, 0.012, 0.013], [0.052, -0.012, 0.015], [0.034, -0.03, 0.017]], 0.0032, 14, 8), C.sky);
      heads(c, [[0, 0.115], [0, -0.115], [0.115, 0], [-0.115, 0]], 0.012, 0.006);
      c.all({r: [0, PI, 0]}); k.take(c);
    }, hang);
    grip.a = {...B.hand(inner, [0.052, 0.032, -0.016], 0.028), n: [0, 0, -1]}; grip.b = {...B.hand(inner, [-0.052, 0.032, -0.016], 0.028), n: [0, 0, -1]};
    B.unit('fuse', (k, bad) => {
      // A strip under glass with two steel ends.
      k.x([[0, 0], [0.0095, 0], [0.0095, 0.052], [0, 0.052]], bad ? C.soot : C.lens, -0.026); for (const s of [-1, 1]) k.x([[0, 0], [0.0125, 0], [0.0125, 0.02], [0, 0.02]], bad ? C.ash : C.steel, s < 0 ? -0.044 : 0.024);
      if (bad) k.x([[0.0098, 0], [0.0104, 0.002], [0.0098, 0.006]], C.ember, -0.004); else k.x([[0, 0], [0.0015, 0], [0.0015, 0.05], [0, 0.05]], C.copper, -0.025);
      k.add(tube([[-0.012, 0, 0.009], [-0.012, 0, 0.024], [0, 0, 0.03], [0.012, 0, 0.024], [0.012, 0, 0.009]], 0.0036, 22, 8), bad ? C.soot : C.red);
    }, inner, [0, -0.057, -0.026], [0, 0, -0.09], {r: [0, PI, 0], grab: [0, 0, 0.026], lie: [-0.4, 0.3, 0]});
    B.unit('contact', (k, bad) => {
      k.box([-0.031, -0.017, 0], [0.031, 0.017, 0.032], bad ? C.ash : C.sky, 0.005); k.box([-0.027, -0.021, 0.008], [0.027, 0.021, 0.024], bad ? C.soot : C.graph, 0.004);
      for (const [i, x] of [-0.018, 0, 0.018].entries()) k.add(tube([[x, 0.012, 0.02], [x, 0.032, 0.022], [x * 1.1, 0.044, 0.006], [x * 1.15, 0.05, -0.012]], 0.0055, 16, 9), bad ? C.soot : [C.cord, C.red, C.cord][i]);
      if (bad) { k.box([-0.026, -0.0175, 0.0], [0.004, -0.004, 0.0335], C.soot, 0.002); k.box([-0.02, -0.014, 0.0325], [0.0, -0.0095, 0.0342], C.ember, 0.0005); }
    }, B.root, [0, 0.088, -0.030], [0, 0.012, 0.1], {grab: [0, 0, 0.032], lie: [-0.5, 0.4, 0]});
    B.unit('bearing', (k, bad) => {
      k.z([[0.031, 0.002], [0.033, 0], [0.0385, 0], [0.0402, 0.002], [0.0402, 0.021], [0.0385, 0.023], [0.033, 0.023], [0.031, 0.021], [0.031, 0.002]], bad ? C.ash : C.titan, 0, [0, 0], 44);
      k.z([[0.0146, 0.002], [0.016, 0], [0.019, 0], [0.0205, 0.002], [0.0205, 0.021], [0.019, 0.023], [0.016, 0.023], [0.0146, 0.021], [0.0146, 0.002]], bad ? C.ash : C.steel, 0, [0, 0], 36);
      k.z([[0.0205, 0.004], [0.031, 0.004], [0.031, 0.013], [0.0205, 0.013]], C.dark, 0, [0, 0], 30);
      for (let i = 0; i < 9; i++) { if (bad && (i === 2 || i === 3)) continue; const a = i / 9 * PI * 2 + (bad && i > 3 ? 0.14 : 0); k.add(new THREE.SphereGeometry(0.0055, 12, 9), bad ? C.gun : C.steel, {p: [0.0258 * Math.cos(a), 0.0258 * Math.sin(a), 0.0155 + (bad ? (i % 3) * 0.003 : 0)]}); }
      if (bad) { k.z([[0.0207, 0], [0.0223, 0.001], [0.0207, 0.002]], C.hot, 0.021, [0, 0], 30); k.box([0.023, 0.01, 0.012], [0.0375, 0.017, 0.026], C.soot, 0.002); }
      for (const s of [-1, 1]) k.box([s * 0.0355 - 0.0035, -0.007, 0.0215], [s * 0.0355 + 0.0035, 0.007, 0.034], bad ? C.ash : C.orange, 0.002);
    }, B.root, [0, 0, -0.038], [0, 0, 0.14], {grab: [0, 0.03, 0.024], lie: [-0.35, 0.25, 0], big: 0.05});
    // The red key.
    const keyG = B.group(B.root, [0.172, -0.142, 0.034]), key = B.mesh('key', (k) => {
      k.z([[0, 0], [0.007, 0], [0.007, 0.06], [0, 0.06]], C.steel, -0.05, [0, 0], 16); k.box([-0.003, -0.013, -0.05], [0.003, 0.013, -0.02], C.steel, 0.001);
      k.z([[0, 0], [0.013, 0], [0.013, 0.012], [0, 0.012]], C.graph, 0.004, [0, 0], 22);
      k.add(pull([...circle(0, 0, 0.032, 26)], 0.012, 0.003, [circle(0, 0, 0.0155, 20)]), C.red, {p: [0, 0, 0.04], r: [0, PI / 2, 0]});
    }, keyG);
    grip.power = B.hand(key, [0, 0, 0.05], 0.05);
    return {
      pose(S) {
        const [cp, ir] = S.k, h = S.hurt, off = 1 - S.on;
        disc.rotation.z = 90 * DEG * part(cp, 0.02, 0.42) + h * 0.35;
        const out = part(cp, 0.40, 0.56), swing = part(cp, 0.5, 1);
        hang.position.z = out * 0.035 + h * 0.012; hang.rotation.y = h * 0.09; hang.rotation.x = h * 0.05;
        arm.rotation.y = -158 * DEG * swing;
        irisG.rotation.z = lerp(-0.35, -0.35 + 62 * DEG, ir);
        const th = SHUT * (1 - ir);
        for (const g of petals) g.rotation.z = g.userData.a + th;
        lockG.rotation.z = -(S.l[0] + S.l[1] + S.l[2]) * 30 * DEG;
        keyG.rotation.z = 90 * DEG * part(off, 0, 0.55); keyG.position.z = 0.034 + 0.052 * part(off, 0.5, 1);
        soot.visible = is(S.flow, 0.22); grease.visible = is(S.flow, 0); inner.visible = cp > 0.4; petals.forEach((g) => { g.visible = cp > 0.4; });
      },
      strip: {on: cap, p: [0, -0.0625, 0.0236], w: 0.122, h: 0.024}, smoke: [0.02, 0.13, 0.08], spark: [0.12, -0.1, 0.06],
    };
  },
};
