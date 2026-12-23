// What the counters sell to eat and drink at once: a bowl of noodles with its
// sticks, something baked, a cup with something hot in it. Three kinds of the
// core (`noodles`, `bun`, `takecup` of mvp-shops.json); what exactly it is, the
// name says. The noodles are eaten with sticks out of the bowl, a pie in three
// bites, the cup is drunk by the common movement (hands/uses.mjs).
import * as THREE from 'three';
import {addThing, dressThing, Kit, P, bbox, lathe, cyl, ring, tube, extr} from '../things.mjs';
import {addHold, gripMatrix, handQ, easeIO, V, POSES, SMALL} from '../hands/rig.mjs';
import {keysMove, atLips, camUp, K} from '../hands/moves.mjs';
import {SHOTS, out, tone, burst} from '../../audio/shots.mjs';

const PI = Math.PI, HALF = 0.11;

Object.assign(SHOTS, {
  /** Noodles drawn in, a breath through the lips. */
  noodle_slurp(E, t, o) { const d = out(E, t, o, 0.05); burst(E, d, t, 'white', 'bandpass', 700, 2300, 3.2, 0.34, 0.30, 0.05); burst(E, d, t + 0.02, 'white', 'bandpass', 380, 900, 5, 0.30, 0.22, 0.04); tone(E, d, t + 0.31, 'sine', 420, 210, 0.05, 0.12, 0.002); },
  /** Two sticks on the rim of a bowl. */
  noodle_tick(E, t, o) { const d = out(E, t, o, 0.04); for (const [s, f] of [[0, 1900], [0.035, 2300]]) { tone(E, d, t + s, 'triangle', f, f * 0.9, 0.035, 0.12, 0.001); burst(E, d, t + s, 'white', 'highpass', 3000, 2600, 0.8, 0.012, 0.10, 0.001); } },
});

// ---------- the bowl
addThing('noodles', (k) => {
  const C = {c: 0x23303a, r: 0.28}, I = {c: 0xece3d2, r: 0.3}, N = {c: 0xe7c887, r: 0.42}, wood = {c: 0xb98a55, r: 0.6}, sticks = new Kit(), pull = new Kit();
  k.add(lathe([[0, 0.004], [0.034, 0.004], [0.036, 0], [0.043, 0], [0.045, 0.006], [0.041, 0.012], [0.058, 0.023], [0.074, 0.045], [0.0815, 0.070], [0.0825, 0.077]], 40), C);
  k.add(ring(0.0795, 0.0827, 0.004, 0.0014, 40), P.orange, {p: [0, 0.0755, 0]});
  k.add(lathe([[0.0797, 0.078], [0.078, 0.068], [0.071, 0.046], [0.056, 0.028], [0, 0.022]], 40), I);
  k.add(lathe([[0.0755, 0.0595], [0, 0.0595]], 36), {c: 0xa85f22, r: 0.08});
  // Noodles in long loops, a half of an egg, meat, greens, a leaf of seaweed at the edge.
  for (let i = 0; i < 11; i++) {
    const a0 = i * 2.4, r0 = 0.014 + (i % 4) * 0.012, cx = Math.cos(a0) * 0.022, cz = Math.sin(a0) * 0.022, pts = [];
    for (let j = 0; j < 9; j++) { const a = a0 + j / 9 * 2 * PI; pts.push([cx + Math.cos(a) * (r0 + (j % 2) * 0.004), 0.0605 + (i % 3) * 0.0026 + Math.sin(a * 2 + i) * 0.0016, cz + Math.sin(a) * (r0 * 0.75 + ((j + 1) % 2) * 0.004)]); }
    k.add(tube(pts, 0.0026, 40, 6, true), i % 3 ? N : {...N, c: 0xf0d79c});
  }
  for (const [x, z, t] of [[-0.036, -0.026, 0.3], [-0.012, -0.045, 1.2]]) {
    k.add(lathe([[0, 0], [0.012, 0.001], [0.0185, 0.006], [0.0195, 0.010], [0.018, 0.0118], [0, 0.0122]], 24), {c: 0xf6f1e6, r: 0.35}, {p: [x, 0.0575, z], r: [0.12, t, 0.1], s: [1.18, 1, 0.92]});
    k.add(lathe([[0.0095, 0], [0.0085, 0.0014], [0, 0.0018]], 20), {c: 0xf09a26, r: 0.4}, {p: [x + 0.0012, 0.0698, z + 0.0014], r: [0.12, t, 0.1]});
  }
  for (let i = 0; i < 3; i++) k.add(bbox(0.044, 0.005, 0.026, 0.002), {c: 0x7d4327, r: 0.5}, {p: [0.030, 0.0635 + i * 0.0045, -0.024 + i * 0.013], r: [0.18, 0.5 + i * 0.12, 0.10]});
  for (let i = 0; i < 14; i++) k.add(ring(0.0016, 0.0034, 0.0022, 0.0004, 10), {c: i % 3 ? 0x5fa63a : 0x8cc85a, r: 0.45}, {p: [-0.012 + Math.cos(i * 2.1) * 0.026, 0.0668 + (i % 3) * 0.001, 0.032 + Math.sin(i * 3.3) * 0.017], r: [0.3 * (i % 2), i, 0.2]});
  k.add(bbox(0.044, 0.046, 0.0016, 0.0006), {c: 0x1f2f22, r: 0.6}, {p: [0.041, 0.079, -0.049], r: [-0.42, -0.70, 0.06]});
  // Two sticks across the rim, their tips to +x.
  for (const s of [-1, 1]) sticks.add(cyl(0.0036, 2 * HALF, 0.0008, 10), wood, {p: [HALF, 0, s * 0.0052], r: [0, 0, PI / 2], s: [1, 1, 1]});
  for (const s of [-1, 1]) sticks.add(cyl(0.0040, 0.03, 0.0008, 10), P.dark, {p: [-HALF + 0.03, 0, s * 0.0052], r: [0, 0, PI / 2]});
  // What the sticks lift: a bundle that hangs from its top; it lies in the bowl until then.
  for (let i = 0; i < 9; i++) { const a = i * 2.4, r = 0.003 + (i % 3) * 0.0022; pull.add(tube([[Math.cos(a) * 0.004, 0.004, Math.sin(a) * 0.006], [Math.cos(a) * r, -0.018, Math.sin(a) * r], [Math.cos(a + 0.6) * r * 1.3, -0.040, Math.sin(a + 0.6) * r * 1.3], [Math.cos(a + 0.2) * r, -0.058 - (i % 4) * 0.004, Math.sin(a + 0.2) * r]], 0.0026, 14, 6), i % 3 ? N : {...N, c: 0xf0d79c}); }
  return {size: [0.166, 0.082, 0.166], bite: {geo: sticks.merge(), p: [0, 0.0835, 0.018]}, lid: {geo: pull.merge(), p: [0, 0.066, 0]}};
});
dressThing('noodles', (g) => { g.userData.thing.lid.visible = false; });

// ---------- what is baked; the longer way along x
const BAKED = {
  /** A pie with a pinched seam. */
  pie(k) {
    const C = {c: 0xc9863c, r: 0.55}, top = {c: 0xa9641f, r: 0.5};
    k.add(new THREE.SphereGeometry(1, 30, 18).toNonIndexed(), C, {p: [0, 0.027, 0], s: [0.068, 0.027, 0.036]});
    k.add(new THREE.SphereGeometry(1, 26, 14).toNonIndexed(), top, {p: [0, 0.0315, 0], s: [0.060, 0.0245, 0.030]});
    for (let i = 0; i < 13; i++) k.add(bbox(0.0075, 0.006, 0.013, 0.0024), C, {p: [-0.048 + i * 0.008, 0.0545 - ((i - 6) / 6) ** 2 * 0.012, 0], r: [0, 0.62, -(i - 6) * 0.05]});
  },
  /** Two slices with cheese and a leaf between. */
  cheese(k) {
    const B = {c: 0xb87a3c, r: 0.7}, S = {c: 0xe9cf9e, r: 0.85};
    const slice = (y) => { k.add(extr([[-0.062, -0.034], [0.062, -0.034], [0.064, 0.014], [0.054, 0.034], [0.018, 0.031], [0, 0.026], [-0.018, 0.031], [-0.054, 0.034], [-0.064, 0.014]], 0.0135, 0.003), B, {p: [0, y, 0], r: [-PI / 2, 0, 0]}); k.add(extr([[-0.057, -0.030], [0.057, -0.030], [0.059, 0.012], [0.050, 0.029], [0.018, 0.027], [0, 0.022], [-0.018, 0.027], [-0.050, 0.029], [-0.059, 0.012]], 0.0142, 0.001), S, {p: [0, y, 0], r: [-PI / 2, 0, 0]}); };
    slice(0.0075); slice(0.034);
    k.add(bbox(0.118, 0.006, 0.066, 0.002), {c: 0xf0b63a, r: 0.4}, {p: [0.002, 0.0205, 0.001], r: [0, 0.05, 0]}); k.add(bbox(0.124, 0.003, 0.072, 0.0012), {c: 0x6fae45, r: 0.5}, {p: [-0.001, 0.0255, 0], r: [0.01, -0.06, 0.01]}); k.add(bbox(0.112, 0.0035, 0.064, 0.0012), {c: 0xd9654a, r: 0.5}, {p: [0, 0.0157, 0.002], r: [0, 0.1, 0]});
  },
  /** A steamed bun, pleated to the middle. */
  steam(k) {
    const C = {c: 0xf2ecdf, r: 0.6};
    k.add(lathe([[0, 0], [0.036, 0.001], [0.046, 0.010], [0.047, 0.021], [0.041, 0.034], [0.028, 0.044], [0.012, 0.049], [0, 0.048]], 36), C, {s: [1.16, 1, 1]});
    for (let i = 0; i < 11; i++) { const a = i / 11 * 2 * PI; k.add(tube([[Math.cos(a) * 0.007, 0.0500, Math.sin(a) * 0.006], [Math.cos(a + 0.28) * 0.022, 0.0482, Math.sin(a + 0.28) * 0.019], [Math.cos(a + 0.42) * 0.038, 0.0385, Math.sin(a + 0.42) * 0.033]], 0.0021, 10, 6), C); }
    k.add(cyl(0.042, 0.0016, 0.0005, 30), {c: 0xd8c79c, r: 0.8}, {p: [0, 0, 0], s: [1.16, 1, 1]});
  },
  /** A sandwich cut across, in a paper sleeve. */
  fish(k) {
    const S = {c: 0xe7d3a8, r: 0.85}, tri = [[-0.062, -0.030], [0.062, -0.030], [-0.062, 0.046]], in1 = [[-0.058, -0.026], [0.054, -0.026], [-0.058, 0.041]];
    const lay = (pts, y, h, paint, b = 0.0014) => k.add(extr(pts, h, b), paint, {p: [0.004, y, -0.006], r: [-PI / 2, 0, 0]});
    lay(tri, 0.0075, 0.013, S); lay(in1, 0.0165, 0.005, {c: 0x74b04a, r: 0.5}); lay(tri.map(([x, y]) => [x * 1.01, y * 1.01]), 0.0225, 0.007, {c: 0xe79a72, r: 0.45}); lay(in1, 0.028, 0.004, {c: 0xf4efe4, r: 0.4}); lay(tri, 0.037, 0.013, S);
    k.add(extr([[-0.066, -0.0335], [0.020, -0.0335], [-0.066, 0.0185]], 0.050, 0.001), {c: 0xd9e6ea, r: 0.55}, {p: [0.003, 0.0225, -0.006], r: [-PI / 2, 0, 0]}); k.add(bbox(0.032, 0.0512, 0.003, 0.0008), P.blue, {p: [-0.032, 0.0225, 0.0282]});
  },
};
const LOOK = (name = '') => (/сыр/i.test(name) ? 'cheese' : /булочка/i.test(name) ? 'steam' : /сэндвич/i.test(name) ? 'fish' : 'pie');
const baked = new Map();
const bakedOf = (id) => { if (!baked.has(id)) { const k = new Kit(); BAKED[id](k); baked.set(id, k.merge()); } return baked.get(id); };
addThing('bun', (k) => { BAKED.pie(k); return {size: [0.136, 0.056, 0.074]}; });
dressThing('bun', (g, d) => { const id = LOOK(d.name); if (id !== 'pie') g.userData.thing.body.geometry = bakedOf(id); });

// ---------- the cup and the mug
const INSIDE = {geo: () => lathe([[0, 0.007], [0.0285, 0.008], [0.0300, 0.014], [0.0355, 0.098], [0, 0.098]], 28), y0: 0.007, y1: 0.094, r: 0.034, ml: 300};
addThing('takecup', (k) => {
  const W = {c: 0xf3f0ea, r: 0.6};
  k.add(lathe([[0, 0.005], [0.0275, 0.005], [0.0278, 0], [0.0295, 0], [0.0305, 0.004], [0.0372, 0.104]], 34), W); k.add(lathe([[0.0372, 0.104], [0.0386, 0.1055], [0.0386, 0.1085], [0.0372, 0.110], [0.0358, 0.1085], [0.0358, 0.104]], 34), W);
  k.add(lathe([[0.0360, 0.104], [0.0292, 0.0075], [0, 0.0065]], 34), {c: 0xe8e2d6, r: 0.6});
  // A sleeve of ribbed card, a band of the shop's colour.
  k.add(lathe([[0.0329, 0.028], [0.0345, 0.0285], [0.0378, 0.078], [0.0363, 0.0785]], 34), P.carton); k.add(lathe([[0.03575, 0.050], [0.0364, 0.0505], [0.0370, 0.060], [0.0364, 0.0605]], 34), P.orange);
  return {size: [0.078, 0.11, 0.078], water: {geo: INSIDE.geo(), y0: INSIDE.y0, y1: INSIDE.y1, r: INSIDE.r, ml: INSIDE.ml}};
});
let MUG = null;
function mug() {
  if (MUG) return MUG;
  const k = new Kit(), C = {c: 0x34424c, r: 0.32}, I = {c: 0xd9d2c4, r: 0.35};
  k.add(lathe([[0, 0.004], [0.030, 0.004], [0.032, 0], [0.036, 0], [0.0385, 0.004], [0.0395, 0.012], [0.0395, 0.103], [0.0385, 0.109], [0.0372, 0.110], [0.0362, 0.108]], 36), C); k.add(lathe([[0.0362, 0.108], [0.0355, 0.02], [0.0300, 0.008], [0, 0.0066]], 36), I);
  k.add(tube([[0.037, 0.088, 0], [0.055, 0.091, 0], [0.069, 0.078, 0], [0.070, 0.045, 0], [0.057, 0.028, 0], [0.037, 0.030, 0]], 0.0056, 24, 10), C, {s: [1, 1, 1.35]}); k.add(ring(0.0392, 0.0402, 0.006, 0.001, 36), P.orange, {p: [0, 0.092, 0]});
  return (MUG = k.merge());
}
/** What is poured, by its name: the colour of it, of its surface. */
const POUR = [[/коф/i, 0x2a1509, [0.12, 0.05, 0.02], 0.98], [/бульон/i, 0xc88a35, [0.62, 0.36, 0.10], 0.86], [/эл/i, 0xb8621a, [0.86, 0.70, 0.45], 0.84], [/квас/i, 0x54290f, [0.42, 0.26, 0.12], 0.93]];
dressThing('takecup', (g, d) => {
  const u = g.userData.thing;
  if (/^кружка/i.test(d.name ?? '')) u.body.geometry = mug();
  const q = d.tea && POUR.find(([re]) => re.test(d.name ?? '')), w = u.water?.material;
  if (q && w) { w.userData.tea = true; w.color.setHex(q[1]); w.userData.top.value.setRGB(...q[2]); w.opacity = q[3]; }
});

addHold('noodles', {type: 'palm', p: [0, 0, 0], yaw: 0.2});
addHold('bun', {type: 'grip', R: 0.027, p: [0.010, 0.027, 0], r: [0, 0, -PI / 2], mouth: [-0.068, 0.027, 0]});
addHold('takecup', {type: 'grip', R: 0.0355, p: [0, 0.055, 0], r: [0, -2.36, 0], mouth: [0.0265, 0.1085, 0.0265]});

// ---------- eating
/** The left hand's pinch (hands/uses.mjs, the bar of the ration): where the fingers meet, the way out of them, its upper side. */
const TIPS = V(0.034, -0.073, -0.110), OUT = V(0, -0.70, -0.714), TOP = V(0, 0.714, -0.70), REACH = 0.150;
const IN_HAND = new THREE.Matrix4().makeBasis(V(1, 0, 0), TOP, OUT.clone().negate()), QH = new THREE.Quaternion().setFromRotationMatrix(IN_HAND).invert();
/** The hand's turn when what it pinches points along `to`, its upper side along `top`. */
const holds = (to, top) => { const z = to.clone().normalize().negate(), y = top.clone(); y.addScaledVector(z, -y.dot(z)).normalize(); return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(V().crossVectors(y, z), y, z)).multiply(QH); };

export function createEating(R) {
  const ctx = R.hands.ctx, {rig} = ctx;
  const done = (d) => { const r = ctx.send('thing_use', {thing: d.id}, null); if (r.ok) R.toast(d.hot ? 'Горячее' : 'Вы поели', d.hot ? 'сил больше, сытость дольше' : 'раны заживают быстрее'); return r.ok; };

  /** The bowl before the chest, the sticks in the left hand: three mouthfuls. */
  function noodles(d) {
    const u = ctx.held.group.userData.thing, up = V(0.02, 0.93, 0.36).normalize(), ax = V(0.99, 0, -0.05); ax.addScaledVector(up, -ax.dot(up)).normalize();
    const az = V().crossVectors(ax, up), T = new THREE.Matrix4().makeBasis(ax, up, az).setPosition(0.030, -0.245, -0.345), w0 = V(), q0 = new THREE.Quaternion(), s0 = V();
    T.clone().multiply(gripMatrix('noodles').invert()).decompose(w0, q0, s0);
    const bowl = {w: w0, q: q0, pose: POSES.palm, k: 0.75}, down = K([0.24, -0.62, -0.18], [-0.30, -0.35, -0.9], [0.10, -0.95, -0.25]);
    const inBowl = (x, y, z) => V(x, y, z).applyMatrix4(T), pose = POSES.pinch, out3 = V().copy(TIPS).addScaledVector(OUT, REACH);
    /** The hand whose sticks' tips are at `tip` and point along `to`. */
    const tip = (p, to, top = V(0, 1, 0.1)) => { const q = holds(to, top); return {w: out3.clone().applyQuaternion(q).negate().add(p), q, pose, k: 0.75}; };
    const rest = tip(inBowl(HALF, 0.0835, 0.018), ax, up), dip = tip(inBowl(0.004, 0.044, 0.006), V(0.70, -0.70, -0.12)), dip2 = tip(inBowl(-0.016, 0.046, -0.010), V(0.74, -0.66, -0.10)), lift = tip(inBowl(-0.010, 0.135, 0.02), V(0.86, -0.42, 0.10)), lips = tip(V(0.004, -0.080, -0.120), V(0.86, 0.10, 0.50));
    const mouthful = [[0.225, 0.40], [0.475, 0.62], [0.695, 0.84]]; // lifted … gone
    const L = [{t: 0, rest: true}, {t: 0.115, ...rest}, {t: 0.145, ...rest}, {t: 0.195, ...dip}, {t: 0.225, ...dip2}, {t: 0.265, ...lift}, {t: 0.325, ...lips}, {t: 0.395, ...lips}, {t: 0.445, ...dip}, {t: 0.475, ...dip2}, {t: 0.505, ...lift}, {t: 0.555, ...lips}, {t: 0.615, ...lips}, {t: 0.665, ...dip}, {t: 0.695, ...dip2}, {t: 0.725, ...lift}, {t: 0.775, ...lips}, {t: 0.835, ...lips}, {t: 0.95, rest: true}];
    const S = new THREE.Matrix4().makeBasis(OUT, TOP, V().crossVectors(OUT, TOP)).setPosition(V().copy(TIPS).addScaledVector(OUT, REACH - HALF)), B = new THREE.Matrix4(), G = new THREE.Matrix4(), pt = V(), qd = new THREE.Quaternion(), sc = V(), Y = V(0, 1, 0);
    let p0 = 0, inHand = false, n = 0, ticked = false;
    const back = () => { for (const m of [u.bite, u.lid]) if (m) { m.matrixAutoUpdate = true; m.updateMatrix(); } if (u.lid) u.lid.visible = false; };
    return ctx.play(Object.assign(keysMove({
      clip: 'eat', s: 5.4, at: 0.95,
      R: [{t: 0, rest: true}, {t: 0.09, ...bowl}, {t: 0.86, ...bowl}, {t: 0.95, ...down, pose: POSES.palm, k: SMALL}, {t: 1, rest: true}], L,
      step: (p) => {
        p0 = p;
        if (!inHand && p >= 0.14) { inHand = true; R.sfx('noodle_tick', {gain: 0.35}); }
        if (!ticked && p > 0.44) { ticked = true; R.sfx('noodle_tick', {gain: 0.15}); }
        if (n < 3 && p > mouthful[n][0] + 0.115) { n++; R.sfx('noodle_slurp', {gain: 0.42, k: Math.random()}); }
      },
      run: () => { if (!done(d)) back(); },
      end: () => { if (ctx.held?.id === d.id) back(); },
    }), {
      placed: () => {
        if (!inHand || !u.bite) return;
        const inv = G.copy(rig.holder.matrix).invert().clone();
        u.bite.visible = p0 < 0.93; u.bite.matrixAutoUpdate = false;
        B.copy(rig.L.H).multiply(S); u.bite.matrix.multiplyMatrices(inv, B);
        // What hangs from the tips goes in at the lips.
        const m = mouthful.find(([a, b]) => p0 > a && p0 < b);
        u.lid.visible = !!m; if (!m) return;
        const left = 1 - easeIO((p0 - (m[0] + 0.105)) / (m[1] - m[0] - 0.115)), grown = easeIO((p0 - m[0]) / 0.03);
        pt.set(HALF - 0.004, 0, 0).applyMatrix4(B); qd.setFromUnitVectors(Y, camUp(rig));
        u.lid.matrixAutoUpdate = false; u.lid.matrix.multiplyMatrices(inv, G.compose(pt, qd, sc.set(1, Math.max(0.02, left * grown), 1)));
        if (left < 0.03) u.lid.visible = false;
      },
    }));
  }

  /** A pie in three bites: the bitten end is at the lips each time. */
  function bun(d) {
    const u = ctx.held.group.userData.thing, long = 0.134, M = atLips('bun', 0.30), inv = gripMatrix('bun').invert(), p1 = V(), q1 = new THREE.Quaternion(), s1 = V(), dir = V(1, 0, 0);
    let left = 1, n = 0;
    M.clone().multiply(inv).decompose(p1, q1, s1);
    dir.transformDirection(M); // from the bitten end to the other
    const lips = {w: () => V().copy(p1).addScaledVector(dir, -(1 - left) * long), q: q1, k: 0.86}, low = {w: () => V().copy(p1).addScaledVector(dir, 0.05).add(V(0.03, -0.085, -0.05)), q: q1, k: 0.8};
    const bites = [0.27, 0.51, 0.75];
    const shape = () => { u.body.scale.x = left; u.body.position.x = (1 - left) * long / 2; }, whole = () => { u.body.scale.x = 1; u.body.position.x = 0; };
    return ctx.play(Object.assign(keysMove({
      clip: 'eat', s: 3.6, at: 0.90,
      R: [{t: 0, rest: true}, {t: 0.19, ...lips}, {t: 0.29, ...lips}, {t: 0.37, ...low}, {t: 0.44, ...lips}, {t: 0.53, ...lips}, {t: 0.61, ...low}, {t: 0.68, ...lips}, {t: 0.77, ...lips}, {t: 1, rest: true}],
      step: (p) => { if (n < 3 && p > bites[n]) { n++; left = 1 - n / 3; if (left < 0.02) u.body.visible = false; else shape(); R.sfx('hand_bite', {gain: 0.5, k: Math.random()}); } },
      run: () => { if (!done(d)) { u.body.visible = true; whole(); } },
      end: () => { if (ctx.held?.id === d.id) { u.body.visible = true; whole(); } },
    }), {}));
  }
  return {
    /** Takes F and the left button for its own kinds; null: not one of them. */
    use(d) {
      if (d.kind !== 'noodles' && d.kind !== 'bun') return null;
      const own = R.st.shops?.unpaid?.[d.id];
      if (own) { R.toast('Сначала оплатите', `${own.price} кр у кассы`); R.sfx('ui', {kind: 'deny', gain: 0.3}); return true; }
      return d.kind === 'noodles' ? noodles(d) : bun(d);
    },
  };
}
void handQ;
