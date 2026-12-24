// The steering drive: a polished rod between two brackets. A stud is drawn
// out of the sleeve, the sleeve slides along the rod and bares what works
// inside: the spool between two crimped collars, a hose, a fuse. The cable is
// screwed on at the end. The rod tells its trouble to the eyes: dry, wet with
// oil or jerking. The two sockets are in the left bracket under a small hatch.
import {THREE, C, DEG, PI, Cord, slab, plateOf, heads, port, is, name, lathe, cyl, tube, pull, pullRing, print, flat, part, line, lerp, clamp} from './common.mjs';

const RZ = 0.082, SHUT = 0.125, OPEN = -0.225, HALF = 0.142;
export default {
  id: 'steer', eye: [0.03, 0.42, 1.12], look: [0.03, -0.05, 0.08], size: 0.27,
  tape: {w: 0.2, d: 0.15, at: [0.11, 0, 0]},
  feel: {hatch: 'snap', stud: 'pull', sleeve: 'roll', power: 'screw', lock: 'ratchet'},
  build(B) {
    const {grip} = B;
    B.mesh('beam', (k) => {
      slab(k, plateOf(0.93, 0.105, 0.03), -0.05, 0.016, C.graph, 0.005); heads(k, [[-0.36, 0.036], [-0.36, -0.036], [0.36, 0.036], [0.36, -0.036]].map(([x, y]) => [x * 1.2, y]), 0.016, 0.006);
      for (const s of [-1, 1]) {
        k.box([s * 0.4 - 0.036, -0.052, 0.0], [s * 0.4 + 0.036, 0.052, 0.124], C.panel, 0.008); k.x([[0.0, 0], [0.034, 0], [0.036, 0.003], [0.036, 0.012], [0.03, 0.016], [0, 0.016]], C.steel, s < 0 ? -0.366 : 0.350, [0, RZ], 34);
        k.box([s * 0.4 - 0.0385, -0.03, 0.03], [s * 0.4 + 0.0385, 0.03, 0.05], C.graph, 0.003);
      }
      port(k, -0.415, 0.021, 0.124, false, [0.03, 0]); port(k, -0.415, -0.021, 0.124, true, [0.03, 0]);
      // The rod: polished on the left where the sleeve goes, a cradle on the right.
      k.x([[0, 0], [0.0205, 0], [0.0205, 0.405], [0, 0.405]], C.titan, -0.36, [0, RZ], 32); k.x([[0, 0], [0.0205, 0], [0.0205, 0.105], [0, 0.105]], C.titan, 0.25, [0, RZ], 32);
      k.box([0.045, -0.034, 0.016], [0.255, 0.034, RZ - 0.012], C.gun, 0.004); for (const x of [0.066, 0.226]) { k.box([x - 0.011, -0.03, 0.03], [x + 0.011, 0.03, RZ + 0.002], C.steel, 0.003); }
      k.box([-0.034, -0.026, 0.016], [0.03, 0.026, 0.05], C.clay, 0.003); for (const y of [-0.0125, 0.0125]) for (const x of [-0.021, 0.017]) k.box([x - 0.005, y - 0.002, 0.048], [x + 0.005, y + 0.002, 0.068], C.copper, 0.001);
      // The name under the beam, and the line of small print beside it.
      slab(k, plateOf(0.29, 0.05, 0.01, 0.03, -0.079), -0.03, 0.018, C.graph, 0.003); name(k, 'РУЛЬ', 0.07, 0.023, [-0.07, -0.08, 0.0186]);
    });
    const base = B.root.children[0];
    grip.a = B.hand(base, [-0.415, 0.021, 0.128], 0.024); grip.b = B.hand(base, [-0.415, -0.021, 0.128], 0.024);
    // The hatch over the sockets, on a hinge at its left.
    const hatchG = B.group(B.root, [-0.436, 0, 0.1315]), hatch = B.mesh('hatch', (k) => {
      slab(k, plateOf(0.074, 0.096, 0.008, 0.037, 0), 0, 0.005, C.white, 0.002); for (const y of [-0.045, 0.045]) k.box([0.002, y - 0.0025, -0.0075], [0.072, y + 0.0025, 0.001], C.graph, 0.0008); k.box([0.0685, -0.045, -0.0075], [0.0735, 0.045, 0.001], C.graph, 0.0008);
      k.add(lathe([[0, -0.042], [0.0045, -0.042], [0.0045, 0.042], [0, 0.042]], 14), C.steel); k.box([0.055, -0.022, 0.004], [0.069, 0.022, 0.015], C.orange, 0.003);
    }, hatchG);
    grip.steps.push(B.hand(hatch, [0.062, 0, 0.015], 0.04));
    // Oil on the rod, on the beam under it and in drops below.
    const oil = B.mesh('oil', (k) => {
      for (let i = 0; i < 9; i++) k.add(new THREE.SphereGeometry(0.0075 + (i * 7 % 5) * 0.0013, 12, 9), C.oil, {p: [-0.315 + i * 0.034, -0.0185 + (i * 5 % 3) * 0.002, RZ + 0.006 + (i % 2) * 0.006], s: [1.7, 0.75, 1]});
      for (const [x, y, r] of [[-0.29, -0.02, 0.026], [-0.2, -0.034, 0.034], [-0.1, -0.026, 0.028]]) k.add(new THREE.SphereGeometry(r, 18, 12), C.oil, {p: [x, y, 0.016], s: [1.35, 0.8, 0.07]});
      for (const [x, y] of [[-0.27, -0.064], [-0.205, -0.078], [-0.13, -0.066]]) k.add(new THREE.SphereGeometry(0.006, 10, 8), C.oil, {p: [x, y, 0.012], s: [0.8, 1.9, 0.8]});
    });
    // The sleeve and its stud.
    const sleeveG = B.group(B.root, [SHUT, 0, RZ]), sleeve = B.mesh('sleeve', (k) => {
      k.x([[0.0215, 0.0], [0.05, 0], [0.056, 0.005], [0.056, 0.03], [0.0525, 0.034], [0.0525, 0.25], [0.056, 0.254], [0.056, 0.279], [0.05, 0.284], [0.0215, 0.284]], C.white, -HALF, [0, 0], 48);
      k.x([[0.0565, 0], [0.058, 0.0015], [0.058, 0.0145], [0.0565, 0.016]], C.orange, -HALF + 0.0095, [0, 0], 48); k.x([[0.0565, 0], [0.058, 0.0015], [0.058, 0.0145], [0.0565, 0.016]], C.orange, HALF - 0.0255, [0, 0], 48);
      for (let i = 0; i < 9; i++) k.x([[0.0523, 0], [0.0545, 0.001], [0.0545, 0.0045], [0.0523, 0.0055]], C.graph, -0.052 + i * 0.0125, [0, 0], 44);
      k.add(lathe([[0, 0], [0.0165, 0], [0.0165, 0.012], [0.0135, 0.016], [0, 0.016]], 26), C.graph, {p: [-0.088, 0.048, 0]}); k.mark(print('⟵', {w: 90, h: 54, bg: '#e6eaed', fg: '#b4500f', size: 60}), 0.04, 0.024, [0.088, 0.0, 0.0532]);
    }, sleeveG);
    const studG = B.group(sleeveG, [-0.088, 0.063, 0]), stud = B.mesh('stud', (k) => { k.add(lathe([[0, -0.05], [0.0062, -0.049], [0.0075, -0.045], [0.0075, 0], [0.0125, 0.001], [0.0125, 0.01], [0.009, 0.013], [0, 0.013]], 22), C.steel); pullRing(k, [0, 0.0315, 0], 0.0205, 0.0036); }, studG);
    grip.steps.push(B.hand(stud, [0, 0.032, 0], 0.045), B.hand(sleeve, [0, 0, 0.056], 0.09));
    const wire = new Cord(sleeveG, 0.0018, C.steel, 16, 6), wa = [-0.06, 0.054, 0.012], wb = [0, 0, 0];
    // Two crimped collars hold the spool.
    const collars = [0.066, 0.226].map((x) => {
      const g = B.group(B.root, [x, 0, RZ]), m = B.mesh('collar', (k) => { k.x([[0.0225, 0.0], [0.031, 0], [0.033, 0.002], [0.033, 0.016], [0.031, 0.018], [0.0225, 0.018]], C.steel, -0.009, [0, 0], 34); k.box([-0.0075, 0.026, -0.0085], [0.0075, 0.057, 0.0085], C.orange, 0.003); k.box([-0.0085, 0.052, -0.0095], [0.0085, 0.06, 0.0095], C.graph, 0.0025); }, g);
      grip.locks.push(B.hand(m, [0, 0.05, 0], 0.03));
      return g;
    });
    B.unit('spool', (k, bad) => {
      // A piston with three lands; the dead one is scored blue and burnt.
      k.x([[0, 0], [0.0135, 0], [0.0135, 0.012], [0.0195, 0.014], [0.0195, 0.036], [0.0115, 0.038], [0.0115, 0.05], [0.0195, 0.052], [0.0195, 0.082], [0.0115, 0.084], [0.0115, 0.096], [0.0195, 0.098], [0.0195, 0.12], [0.0135, 0.122], [0.0135, 0.134], [0, 0.134]], bad ? C.ash : C.titan, -0.067, [0, 0], 32);
      if (bad) { k.x([[0.0197, 0], [0.0209, 0.004], [0.0197, 0.02]], C.soot, -0.012, [0, 0], 30); k.x([[0.0198, 0], [0.0214, 0.0015], [0.0198, 0.003]], C.hot, 0.004, [0, 0], 30); } else for (const x of [-0.047, 0.037]) k.x([[0.0197, 0], [0.0203, 0.0008], [0.0197, 0.0016]], C.brass, x, [0, 0], 30);
      k.add(tube([[-0.018, 0.004, 0.016], [-0.018, 0.012, 0.036], [0, 0.015, 0.043], [0.018, 0.012, 0.036], [0.018, 0.004, 0.016]], 0.0042, 24, 10), bad ? C.ash : C.orange);
    }, B.root, [0.146, 0, RZ], [0, 0.04, 0.13], {grab: [0, 0.014, 0.041], lie: [0, 0.3, 0], big: 0.07});
    B.unit('hose', (k, bad) => {
      // A braided hose in a bow over the cradle, two steel ends.
      const arc = [[-0.06, 0, 0.0], [-0.056, 0.03, 0.006], [-0.02, 0.05, 0.012], [0.03, 0.05, 0.012], [0.062, 0.03, 0.006], [0.066, 0, 0.0]], c = new THREE.CatmullRomCurve3(arc.map((p) => new THREE.Vector3(...p)), false, 'catmullrom', 0.3);
      k.add(tube(arc, 0.0088, 60, 12), bad ? C.soot : C.rubber); for (let i = 0; i < 13; i++) { const p = c.getPointAt((i + 0.7) / 14.4), t = c.getTangentAt((i + 0.7) / 14.4); if (bad && (i === 6 || i === 7)) continue; k.add(new THREE.TorusGeometry(0.0089, 0.0011, 6, 16), C.steel, {p: [p.x, p.y, p.z], r: [0, PI / 2 - Math.atan2(t.z, t.x), 0]}); }
      for (const x of [-0.06, 0.066]) k.add(flat(new THREE.CylinderGeometry(0.0125, 0.0125, 0.02, 6)), C.brass, {p: [x, -0.006, 0]});
      if (bad) { k.add(new THREE.SphereGeometry(0.0125, 12, 9), C.oil, {p: [0.006, 0.05, 0.014], s: [1.5, 0.8, 1]}); k.add(tube([[-0.006, 0.055, 0.018], [-0.012, 0.066, 0.03]], 0.0032, 6, 7), C.ash); k.add(tube([[0.014, 0.054, 0.018], [0.022, 0.066, 0.026]], 0.0032, 6, 7), C.ash); }
    }, B.root, [0.145, 0.028, 0.034], [0, 0.13, 0.05], {grab: [0, 0.05, 0.012], lie: [-1.2, 0, 0], big: 0.055});
    B.unit('fuse', (k, bad) => {
      // A flat blade under a clear cover.
      k.box([-0.026, -0.016, 0], [0.026, 0.016, 0.019], bad ? C.soot : C.lens, 0.004); k.box([-0.018, -0.0095, 0.0185], [0.018, 0.0095, 0.0203], bad ? C.bore : C.copper, 0.0006);
      if (bad) k.box([-0.004, -0.0095, 0.0198], [0.0, 0.0095, 0.0212], C.ember, 0.0003);
      k.box([-0.006, -0.0045, 0.02], [0.006, 0.0045, 0.037], bad ? C.ash : C.red, 0.0025);
    }, B.root, [-0.002, 0, 0.056], [0, 0.03, 0.13], {grab: [0, 0, 0.034], lie: [-0.4, -0.3, 0]});
    // The cable's nut at the right end.
    const plugG = B.group(), plug = B.mesh('plug', (k) => {
      k.x([[0, 0], [0.034, 0], [0.036, 0.003], [0.036, 0.032], [0.034, 0.035], [0.021, 0.036], [0.021, 0.052], [0.013, 0.06], [0, 0.06]], C.red, 0, [0, 0], 36); for (let i = 0; i < 14; i++) { k.box([0.004, -0.0024, 0.0345], [0.031, 0.0024, 0.0385], C.red, 0.001); const g = k.list.pop(); g.rotateX(i / 14 * PI * 2); k.list.push(g); }
      k.x([[0, 0], [0.024, 0], [0.024, 0.016], [0, 0.016]], C.graph, -0.015, [0, 0], 26); for (let i = 0; i < 5; i++) k.x([[0, 0], [0.0026, 0], [0.0026, 0.011], [0, 0.011]], C.brass, -0.025, [0.012 * Math.cos(i / 5 * PI * 2), 0.012 * Math.sin(i / 5 * PI * 2)], 8);
      k.box([0.008, 0.0355, -0.003], [0.027, 0.0392, 0.003], C.white, 0.0008);
    }, plugG);
    B.mesh('port', (k) => k.x([[0.0265, 0], [0.034, 0], [0.034, 0.012], [0.0265, 0.012], [0.0265, 0]], C.steel, 0.434, [0, RZ], 34));
    grip.power = B.hand(plug, [0.018, 0, 0.036], 0.055);
    const cord = new Cord(B.root, 0.0105, C.cord), ca = [0.47, -0.07, 0.0], cb = [0, 0, 0];
    return {
      pose(S) {
        const [hk, sk, vk] = S.k, h = S.hurt, off = 1 - S.on;
        hatchG.rotation.y = -125 * DEG * hk; oil.visible = is(S.flow, 0.22);
        // A drive that answers late: it stands, then jumps.
        const beat = is(S.flow, 2) && S.on > 0.5 ? S.t * 1.6 % 1 : 0, jerk = beat > 0.62 ? 0.02 * Math.sin((beat - 0.62) * 50) * (1 - (beat - 0.62) / 0.38) : 0;
        sleeveG.position.x = lerp(SHUT, OPEN, vk) - h * 0.034 + jerk; sleeveG.rotation.x = h * 0.12; sleeveG.rotation.z = h * 0.035;
        // The stud: up, then it hangs beside its hole.
        const up = part(sk, 0, 0.6), over = part(sk, 0.5, 1);
        studG.position.set(lerp(-0.088, -0.045, over), lerp(0.063 + 0.062 * up + h * 0.012, 0.03, over), lerp(0, 0.062, over)); studG.rotation.set(over * 0.35, 0, -over * 0.4 + h * 0.2);
        wb[0] = studG.position.x; wb[1] = studG.position.y + 0.012; wb[2] = studG.position.z; wire.set(wa, wb, [0.03, 0.012, 0.03], [0.01, 0.05, 0.012]);
        collars.forEach((g, i) => { g.rotation.x = 78 * DEG * (S.l[i] ?? 0); });
        const un = line(off, 0, 0.62), fall = part(off, 0.58, 1);
        plugG.position.set(0.449 + un * 0.02 - fall * 0.062, -fall * 0.135, RZ + fall * 0.02); plugG.rotation.set(un * 3.4 * PI, 0, 0); plugG.rotation.z = -fall * 1.3; // it hangs under the end of the rod, before no instrument
        const cz = Math.cos(plugG.rotation.z), sz = Math.sin(plugG.rotation.z); cb[0] = plugG.position.x + 0.058 * cz; cb[1] = plugG.position.y + 0.058 * sz; cb[2] = plugG.position.z;
        cord.set(ca, cb, [0.075, -0.06, 0.05], [0.055 * cz, 0.055 * sz, 0]);
      },
      strip: {on: base, p: [0.09, -0.08, 0.0186], w: 0.14, h: 0.028}, smoke: [0.1, 0.06, 0.1], spark: [0.02, -0.02, 0.14],
    };
  },
};
