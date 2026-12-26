// The drive of the gun's ring: a split collar round an upright shaft. A pin
// is drawn by its ring, the claw goes over its centre, the two halves open
// like a clam; inside a worm stands against its wheel between two clamps, the
// brushes sit in one half and the fuse in the other. The switch is under a
// little red hood, the two sockets are under a small door at the left. In the
// slit between the halves one sees sparks or shavings when it is ill.
import {THREE, C, DEG, PI, Cord, slab, plateOf, heads, port, is, flicker, lathe, cyl, tube, pull, pullRing, mirror, print, part, lerp} from './common.mjs';
import {L, tag} from '../diag-look/paint.mjs';

const AX = 0.132, RO = 0.1, RI = 0.086, H = 0.098;
/** Half a tube round the shaft: from angle a0 to a1 (0 = right, 90° = to the person), y0 … y1. */
function shell(k, r0, r1, a0, a1, y0, y1, paint, b = 0.002) {
  const p = [], n = 22;
  for (let i = 0; i <= n; i++) { const a = lerp(a0, a1, i / n) * DEG; p.push([r1 * Math.cos(a), r1 * Math.sin(a)]); }
  for (let i = n; i >= 0; i--) { const a = lerp(a0, a1, i / n) * DEG; p.push([r0 * Math.cos(a), r0 * Math.sin(a)]); }
  k.add(pull(p, y1 - y0, b), paint, {r: [PI / 2, 0, 0], p: [0, (y0 + y1) / 2, 0]});
}
/** Teeth round an upright body. */
const teeth = (k, r, y0, y1, n, w, paint) => { for (let i = 0; i < n; i++) { k.box([-w, y0, r - 0.002], [w, y1, r + 0.0065], paint, 0.0012); const g = k.list.pop(); g.rotateY(i / n * PI * 2); k.list.push(g); } };
export default {
  id: 'gun', eye: [-0.02, 0.3, 1.08], look: [-0.04, -0.03, 0.10], size: 0.25,
  tape: {w: 0.12, d: 0.265},
  feel: {door: 'snap', pin: 'pull', claw: 'snap', clam: 'roll', power: 'snap', lock: 'twist'},
  build(B) {
    const {grip} = B;
    B.mesh('bracket', (k) => {
      slab(k, plateOf(0.19, 0.37, 0.03), -0.05, 0.02, L.body, 0.005); slab(k, plateOf(0.64, 0.115, 0.018), -0.05, 0.016, L.body, 0.005);
      heads(k, [[-0.072, 0.162], [0.072, 0.162], [-0.072, -0.162], [0.072, -0.162]], 0.02, 0.0065, L.iron);
      // Two arms hold the shaft, the wheel of the ring runs on it above.
      for (const s of [-1, 1]) { k.box([-0.042, s * 0.13 - 0.0135, 0.0], [0.042, s * 0.13 + 0.0135, AX + 0.014], L.cast, 0.005); k.add(lathe([[0, 0], [0.042, 0], [0.044, 0.002], [0.044, 0.025], [0.042, 0.027], [0, 0.027]], 34), L.cast, {p: [0, s * 0.13 - 0.0135, AX + 0.012]}); }
      k.add(cyl(0.0185, 0.36, 0.002, 26), C.steel, {p: [0, -0.155, AX]});
      const w = new k.constructor(); w.add(lathe([[0.018, 0], [0.056, 0], [0.056, 0.02], [0.04, 0.022], [0.04, 0.026], [0.018, 0.026]], 40), C.steel); teeth(w, 0.056, 0.001, 0.019, 22, 0.0042, C.steel); w.all({p: [0, 0.158, AX]}); k.take(w);
      // The wheel that the worm turns.
      const q = new k.constructor(); q.add(lathe([[0.018, 0], [0.036, 0], [0.038, 0.004], [0.038, 0.05], [0.036, 0.054], [0.018, 0.054]], 36), C.brass); teeth(q, 0.037, 0.004, 0.05, 18, 0.0036, C.brass); q.all({p: [0, -0.027, AX]}); k.take(q);
      for (const y of [-0.084, 0.066]) k.box([-0.026, y, AX - 0.02], [0.026, y + 0.018, AX + 0.052], C.graph, 0.003);
      // The sockets at the left, the box of the switch at the right.
      port(k, -0.286, -0.012, 0.016, false, [0, 0.029]); port(k, -0.24, -0.012, 0.016, true, [0, 0.029]);
      k.box([0.2, -0.042, 0.015], [0.3, 0.042, 0.03], L.black, 0.004); k.z([[0, 0], [0.012, 0], [0.012, 0.004], [0.008, 0.007], [0, 0.007]], C.steel, 0.029, [0.25, -0.012], 24);
      tag(k, 'БАШНЯ', 0.056, 0.0135, 0.25, -0.0495, 0.0162);
      slab(k, plateOf(0.17, 0.044, 0.01, -0.228, -0.078), -0.03, 0.012, L.body, 0.003); slab(k, plateOf(0.094, 0.084, 0.008, -0.263, 0), 0.0145, 0.0164, L.petrol, 0.0004); // the line of small print is on it
    });
    const base = B.root.children[0];
    grip.a = B.hand(base, [-0.286, -0.012, 0.02], 0.026); grip.b = B.hand(base, [-0.24, -0.012, 0.02], 0.026);
    // The door over the sockets, on a hinge at its left.
    const doorG = B.group(B.root, [-0.313, 0, 0.026]), door = B.mesh('door', (k) => {
      slab(k, plateOf(0.1, 0.088, 0.008, 0.05, 0), 0, 0.005, L.coat, 0.002); for (const y of [-0.026, 0.026]) k.box([0.016, y - 0.0025, 0.0045], [0.066, y + 0.0025, 0.0056], L.coat2, 0.0003); for (const y of [-0.041, 0.041]) k.box([0.002, y - 0.0025, -0.0095], [0.098, y + 0.0025, 0.001], C.graph, 0.0008); k.box([0.0945, -0.041, -0.0095], [0.0995, 0.041, 0.001], C.graph, 0.0008);
      k.add(lathe([[0, -0.038], [0.0045, -0.038], [0.0045, 0.038], [0, 0.038]], 14), C.steel); k.box([0.079, -0.017, 0.004], [0.093, 0.017, 0.013], L.orange, 0.0025);
    }, doorG);
    grip.steps.push(B.hand(door, [0.086, 0, 0.016], 0.042));
    // In the slit: what jumps there, what hangs out of it.
    const arcs = B.mesh('arcs', (k) => { for (const [y, l] of [[0.066, 0.016], [0.04, 0.01], [-0.044, 0.012], [-0.072, 0.015]]) { k.box([-0.0028, y - l / 2, 0], [0.0028, y + l / 2, 0.006], C.red_on, 0.001); k.box([-0.0012, y - l, 0.002], [0.0012, y + l, 0.0085], C.ember, 0.0004); } }, B.root, [0, 0, AX + RO - 0.004]);
    const chips = B.mesh('chips', (k) => {
      for (let i = 0; i < 13; i++) { const y = -0.088 + (i * 11 % 13) * 0.0145; if (Math.abs(y) < 0.03) continue; k.add(new THREE.TorusGeometry(0.0062 + (i % 3) * 0.0016, 0.0011, 6, 14, 4.4), i % 2 ? C.brass : C.titan, {p: [(i % 3 - 1) * 0.004, y, 0.004 + (i % 2) * 0.003], r: [0.4 + i, i * 1.7, i * 0.9]}); }
      for (let i = 0; i < 14; i++) k.box([-0.034 + (i * 29 % 68) / 1000, -0.1165, -0.018 + (i * 17 % 40) / 1000], [-0.024 + (i * 29 % 68) / 1000, -0.1135, -0.014 + (i * 17 % 40) / 1000], i % 2 ? C.brass : C.titan, 0.0005);
    }, B.root, [0, 0, AX + RO]);
    // The two halves, on one hinge at the back.
    const halves = [-1, 1].map((s) => {
      const hinge = B.group(B.root, [s * 0.012, 0, AX - 0.09]), body = B.group(hinge, [-s * 0.012, 0, 0.09]);
      const m = B.mesh(`half${s}`, (k) => {
        const c = new k.constructor();
        shell(c, RI, RO, -82, 88.5, -H, H, L.iron, 0.0025); for (const y of [-H, H - 0.02]) shell(c, RI - 0.002, RO + 0.004, -84, 88.5, y, y + 0.02, L.cast, 0.002);
        for (let i = 0; i < 3; i++) shell(c, RO - 0.001, RO + 0.0025, 14, 58, -0.03 + i * 0.022, -0.02 + i * 0.022, L.cast, 0.0008);
        shell(c, RI - 0.0015, RI + 0.0005, -70, 78, -0.074, 0.074, L.primer2, 0.0004);
        if (s < 0) c.list.forEach(mirror); // the left half is the right one in a glass
        k.take(c);
        if (s < 0) { k.box([-0.036, -0.026, RO - 0.008], [-0.006, 0.026, RO + 0.013], C.steel, 0.003); } else { for (const y of [-0.034, 0.024]) k.box([0.008, y, RO - 0.008], [0.036, y + 0.01, RO + 0.02], C.steel, 0.002); }
      }, body);
      return {s, hinge, body, m};
    });
    // The claw on the right half, and the pin through it.
    const clawG = B.group(halves[1].body, [0.022, 0, RO + 0.013]), claw = B.mesh('claw', (k) => {
      k.add(cyl(0.0055, 0.066, 0.001, 16), C.steel, {p: [0, -0.033, 0]});
      k.box([0.0, -0.022, -0.004], [0.036, 0.022, 0.0095], L.cast, 0.004); { const t = new k.constructor(); t.box([0, -0.022, -0.005], [0.07, 0.022, 0.0075], C.orange, 0.004); for (let i = 0; i < 4; i++) t.box([0.03 + i * 0.01, -0.016, 0.0065], [0.034 + i * 0.01, 0.016, 0.0095], C.graph, 0.0008); t.all({p: [0.031, 0, 0.001], r: [0, 0.62, 0]}); k.take(t); }
      k.add(tube([[0.004, -0.015, 0.004], [-0.034, -0.015, 0.008], [-0.045, 0, 0.007], [-0.034, 0.015, 0.008], [0.004, 0.015, 0.004]], 0.0036, 26, 8), C.steel);
    }, clawG);
    const pinG = B.group(), pin = B.mesh('pin', (k) => {
      k.add(lathe([[0, -0.078], [0.0032, -0.076], [0.0042, -0.07], [0.0042, 0.0], [0.0075, 0.002], [0.0075, 0.012], [0, 0.014]], 18), C.steel); pullRing(k, [0, 0.0345, 0], 0.0215, 0.0036);
      k.box([-0.0012, 0.0, 0.002], [0.0012, 0.002, 0.012], C.steel, 0.0004); k.mark(print('ЧЕКА', {w: 100, h: 40, bg: '#c8402f', fg: '#ffffff'}), 0.05, 0.02, [0.0, -0.012 - 0.0145, 0.0055]);
    }, pinG);
    grip.steps.push(B.hand(pin, [0, 0.034, 0], 0.045), B.hand(claw, [0.075, 0, -0.018], 0.055), B.hand(halves[1].m, [0.03, 0, RO + 0.02], 0.08));
    const wire = new Cord(B.root, 0.0018, C.steel, 16, 6), wa = [0.036, 0.13, AX + 0.03], wb = [0, 0, 0];
    // The clamps of the worm.
    const clamps = [[0.074, 1], [-0.074, -1]].map(([y, s]) => {
      const g = B.group(B.root, [0.019, y, AX + 0.052]), m = B.mesh('clamp', (k) => { k.z([[0, 0], [0.0085, 0], [0.0085, 0.008], [0.006, 0.01], [0, 0.01]], C.steel, 0, [0, 0], 18); k.box([-0.052, -0.008, 0.0015], [0.01, 0.008, 0.0095], C.orange, 0.0025); }, g);
      grip.locks.push(B.hand(m, [-0.03, 0, 0.01], 0.03));
      return {g, s};
    });
    B.unit('worm', (k, bad) => {
      k.add(lathe([[0, -0.062], [0.0085, -0.062], [0.0085, -0.05], [0.013, -0.048], [0.013, 0.048], [0.0085, 0.05], [0.0085, 0.062], [0, 0.062]], 24), C.steel);
      // The thread: a tube round it, worn flat in the middle when it is dead.
      const run = (y0, y1, r) => { const p = []; for (let i = 0; i <= 60; i++) { const t = i / 60, y = lerp(y0, y1, t), a = (y - y0) / 0.0165 * PI * 2; p.push([r * Math.cos(a), y, r * Math.sin(a)]); } return p; };
      if (bad) { k.add(tube(run(-0.044, -0.022, 0.0165), 0.0044, 90, 7), C.ash); k.add(tube(run(0.024, 0.044, 0.0165), 0.0044, 90, 7), C.ash); k.add(lathe([[0.0145, -0.02], [0.0165, -0.012], [0.0145, 0.0], [0.0168, 0.012], [0.0145, 0.022]], 24), C.soot); k.add(lathe([[0.0167, 0.0085], [0.0174, 0.0105], [0.0167, 0.0125]], 24), C.hot); } else k.add(tube(run(-0.044, 0.044, 0.0165), 0.0044, 240, 7), C.titan);
      k.add(tube([[0, -0.015, 0.018], [0, -0.013, 0.034], [0, 0, 0.04], [0, 0.013, 0.034], [0, 0.015, 0.018]], 0.0042, 22, 10), bad ? C.ash : C.orange);
    }, B.root, [0, 0, AX + 0.052], [0, 0, 0.13], {grab: [0, 0, 0.038], lie: [0, 0.2, 1.4], big: 0.06});
    // In the halves: brushes on the left, the fuse on the right; each looks at the shaft.
    const wall = (s, a) => { const g = B.group(halves[s < 0 ? 0 : 1].body, [s * (RI - 0.002) * Math.cos(a), 0, (RI - 0.002) * Math.sin(a)], [0, 0, 0]); g.rotation.y = Math.atan2(-s * Math.cos(a), -Math.sin(a)); return g; };
    const wl = wall(-1, 0.05), wr = wall(1, 0.05);
    const seat = (k) => { k.box([-0.036, -0.034, 0], [0.036, 0.034, 0.006], C.clay, 0.002); for (const s of [-1, 1]) k.box([s * 0.026 - 0.004, -0.02, 0.005], [s * 0.026 + 0.004, 0.02, 0.0125], C.copper, 0.001); };
    B.mesh('seat', seat, wl); B.mesh('seat', seat, wr);
    B.unit('brush', (k, bad) => {
      k.box([-0.021, -0.026, 0], [0.021, 0.026, 0.014], bad ? C.ash : C.brass, 0.003); for (const s of [-1, 1]) k.box([s * 0.01 - 0.007, -0.02, 0.012], [s * 0.01 + 0.007, 0.02, bad ? 0.0165 - s * 0.0015 : 0.029], C.bore, 0.0015);
      if (bad) { k.box([-0.018, -0.006, 0.0165], [-0.003, -0.002, 0.0195], C.ember, 0.0006); k.box([-0.022, 0.012, 0.002], [0.022, 0.0275, 0.0152], C.soot, 0.002); }
      k.add(tube([[-0.012, 0.024, 0.008], [-0.012, 0.036, 0.018], [0.0, 0.041, 0.022], [0.012, 0.036, 0.018], [0.012, 0.024, 0.008]], 0.0036, 20, 8), bad ? C.ash : C.orange);
    }, wl, [0, 0, 0.006], [0, 0, 0.11], {grab: [0, 0.03, 0.02], lie: [-0.5, 0.3, 0]});
    B.unit('fuse', (k, bad) => {
      // A screwed cartridge on its side.
      k.add(lathe([[0, -0.03], [0.0125, -0.03], [0.0135, -0.028], [0.0135, -0.017], [0.0105, -0.0155], [0.0105, 0.0155], [0.0135, 0.017], [0.0135, 0.028], [0.0125, 0.03], [0, 0.03]], 26), bad ? C.soot : C.brass, {p: [0, 0, 0.014]});
      k.add(lathe([[0.0112, -0.0145], [0.0112, 0.0145]], 26), bad ? C.bore : C.lens, {p: [0, 0, 0.014]}); if (bad) k.add(lathe([[0.0114, -0.003], [0.0119, -0.001], [0.0114, 0.001]], 26), C.ember, {p: [0, 0, 0.014]});
      k.box([-0.0045, -0.009, 0.024], [0.0045, 0.009, 0.041], bad ? C.ash : C.red, 0.0025);
    }, wr, [0, 0, 0.004], [0, 0, 0.11], {grab: [0, 0, 0.038], lie: [-0.4, 0.2, 0]});
    // The switch under its hood.
    const hoodG = B.group(B.root, [0.25, 0.034, 0.031]);
    const hood = B.mesh('hood', (k) => { k.box([-0.026, -0.06, 0.026], [0.026, 0.002, 0.031], C.red, 0.002); for (const s of [-1, 1]) k.box([s * 0.0245 - 0.002, -0.06, 0.0], [s * 0.0245 + 0.002, 0.002, 0.031], C.red, 0.0015); k.box([-0.026, -0.0625, 0.001], [0.026, -0.0585, 0.031], C.red, 0.0015); k.add(cyl(0.004, 0.056, 0.001, 12), C.steel, {p: [0.028, 0, 0.004], r: [0, 0, PI / 2]}); }, hoodG);
    const togG = B.group(B.root, [0.25, -0.012, 0.034]); B.mesh('toggle', (k) => { k.z([[0, 0], [0.0045, 0], [0.0065, 0.022], [0.006, 0.027], [0, 0.029]], C.steel, 0, [0, 0], 18); }, togG);
    grip.power = {...B.hand(base, [0.25, -0.005, 0.05], 0.055), mesh: hood};
    return {
      pose(S) {
        const [dk, pk, ck, hk] = S.k, h = S.hurt, off = 1 - S.on;
        doorG.rotation.y = -88 * DEG * dk; arcs.visible = is(S.flow, 0.22) && S.on > 0.5 && hk < 0.05 && flicker(S.t * 2.1); chips.visible = is(S.flow, 2) && hk < 0.05;
        for (const q of halves) q.hinge.rotation.y = q.s * (80 * DEG * hk + h * (q.s > 0 ? 0.13 : 0.03));
        clawG.rotation.y = -152 * DEG * ck - h * 0.0;
        // The pin: up out of the claw, then it hangs on its wire.
        const up = part(pk, 0, 0.6), over = part(pk, 0.5, 1), a = h * 0.13;
        pinG.position.set(lerp(0.044 + a * 0.12, 0.118, over), lerp(0.036 + 0.082 * up + h * 0.022, 0.028, over), lerp(AX + RO + 0.014, AX + 0.035, over));
        pinG.rotation.set(over * 0.25, 0, -over * 0.35 - h * 0.35);
        wb[0] = pinG.position.x; wb[1] = pinG.position.y + 0.012; wb[2] = pinG.position.z;
        wire.set(wa, wb, [0.05, 0.01 + 0.04 * (1 - over), 0.02], [0.0, 0.05, 0.0]);
        clamps.forEach((q, i) => { q.g.rotation.z = q.s * -100 * DEG * (S.l[i] ?? 0); });
        hoodG.rotation.x = -112 * DEG * part(off, 0, 0.55); togG.rotation.x = lerp(-0.5, 0.55, part(off, 0.5, 1));
      },
      strip: {on: base, p: [-0.228, -0.078, 0.0126], w: 0.15, h: 0.03}, smoke: [0, 0.2, 0.14], spark: [0.05, 0.02, 0.24],
    };
  },
};
