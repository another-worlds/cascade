// A whole wheel that is changed at the roadside (the story «Конвой»): no
// instruments and no table, only weight. A key with a crank winds the big nut
// off; the wheel in rags is pulled off its axle, rolls aside and falls into
// the dust; the spare that leans on the truck's side is stood up, rolled to
// the hub and pushed on; the nut is wound back until the key clicks. What the
// hands let go stays where it is, and a wheel that falls falls to the end.
// The motions are `jobs.tire` of data/mvp-nodes.json, the truck and its
// spare are squads/convoy.rs and squads/wheel.mjs.
import {THREE, C, PI, DEG, geo, solid, part, line, lerp, ease} from './common.mjs';

/** Where the spare stands and how it leans, where the wheel in rags is rolled to, metres of the mechanism: past the jack, which stands a metre before the hub (squads/jack.mjs). */
const SPARE = [-1.16, 0.62], LEAN = 0.24, NEAR = 0.44, ASIDE = [1.95, 0.42], FLAT = 0.84;
const BELT = [0.34, -0.2, 1.12], CRANK = 0.19;

/** How far a wheel's hub stands out of its middle, metres along the axle (the vehicle's x). */
function faceOf(o) {
  let far = 0.2;
  o.traverse((m) => {
    if (!m.isMesh) return;
    const p = m.geometry.getAttribute('position'), ix = m.geometry.index.array, q = m.position;
    for (let i = 0; i < ix.length; i++) { const j = ix[i]; if (Math.hypot(p.getY(j) + q.y, p.getZ(j) + q.z) < 0.09) far = Math.max(far, Math.abs(p.getX(j) + q.x)); }
  });
  return far;
}
/** Where the bullets tore the band through, degrees round the axle, and how far its two ends stand off, metres. */
const TORN = [[24.5, 57.5, 0.12, -0.045], [139, 155.5, -0.03, 0.085]], REACH = 40;
const round = (a) => ((a % 360) + 540) % 360 - 180;
function peel(a) {
  let d = 0;
  for (const [a0, a1, lo, hi] of TORN) { const p = round(a0 - a), q = round(a - a1); if (p >= -0.6 && p < REACH) d += lo * (1 - Math.max(0, p) / REACH) ** 2; if (q >= -0.6 && q < REACH) d += hi * (1 - Math.max(0, q) / REACH) ** 2; }
  return d;
}
/** The same wheel with pieces of its band and spokes gone and the ends peeled off. */
function rip(m, yaw) {
  const g0 = m.geometry, P = g0.getAttribute('position'), T = g0.getAttribute('aTag'), ix = g0.index.array, g = new THREE.BufferGeometry(), at = new Map(), pos = [], tag = [], idx = [], cy = Math.cos(yaw), sy = Math.sin(yaw);
  // Round the axle: the angle and the radius of a vertex, the mechanism's x to the right.
  const polar = (j) => { const y = P.getY(j) + m.position.y, x = (P.getX(j) + m.position.x) * cy - (P.getZ(j) + m.position.z) * sy; return [Math.atan2(y, x) / DEG, Math.hypot(x, y)]; };
  for (let i = 0; i < ix.length; i += 3) {
    const v = [0, 1, 2].map((k) => polar(ix[i + k])), r = (v[0][1] + v[1][1] + v[2][1]) / 3, a = v[0][0] + (round(v[1][0] - v[0][0]) + round(v[2][0] - v[0][0])) / 3;
    if (r > 0.4 && TORN.some(([a0, a1]) => round(a - a0) > 0 && round(a1 - a) > 0)) continue;
    for (let k = 0; k < 3; k++) {
      const j = ix[i + k];
      if (!at.has(j)) {
        const [t, R] = v[k], d = R > 0.5 && Math.max(v[0][1], v[1][1], v[2][1]) > 0.525 ? peel(t) : 0, ca = Math.cos(t * DEG) * d;
        at.set(j, pos.length / 3); pos.push(P.getX(j) + ca * cy + d * 0.35 * sy, P.getY(j) + Math.sin(t * DEG) * d, P.getZ(j) - ca * sy + d * 0.35 * cy);
        tag.push(T.getX(j), T.getY(j), T.getZ(j), T.getW(j));
      }
      idx.push(at.get(j));
    }
  }
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aTag', new THREE.BufferAttribute(new Uint8Array(tag), 4));
  g.setIndex(idx); g.computeVertexNormals(); g.boundingSphere = g0.boundingSphere;
  m.geometry = g;
}
/** What the bullets did to a wheel `o` (its axle is turned by `yaw` from +z): the band is torn, cords stick out of its ends, spokes hang loose, the hub has holes. */
export function wound(o, yaw) {
  const z0 = faceOf(o), m = new THREE.Mesh(geo('tire:wounds', (k) => {
    const bar = (l, t, w, paint, a, tilt, r, z) => k.add(new THREE.BoxGeometry(l, t, w).translate(l / 2, 0, 0), paint, {r: [0, 0, (a + 90 + tilt) * DEG], p: [Math.cos(a * DEG) * r, Math.sin(a * DEG) * r, z]});
    let n = 0; const any = () => { n = (n * 16807 + 11) % 2147483647; return n / 2147483647; }; n = 7919;
    // The torn ends: rubber across, steel cords out of it, bent every way.
    for (const [a0, a1] of TORN) for (const [a, way] of [[a0, 1], [a1, -1]]) {
      const d = peel(a), r = 0.55 + d, z = d * 0.35, lean = Math.abs(d) * 230 * Math.sign(d) * way;
      k.add(new THREE.BoxGeometry(0.03, 0.058, 0.372), C.rubber, {r: [0, 0, (a + 90 + lean * 0.5) * DEG], p: [Math.cos(a * DEG) * r, Math.sin(a * DEG) * r, z]});
      for (let i = 0; i < 9; i++) {
        const w = -0.165 + i * 0.041 + any() * 0.012, l = 0.045 + any() * 0.1, h = (any() - 0.5) * 0.03, t = (a + 90 * way + lean * 0.4 + (any() - 0.5) * 46) * DEG, x = Math.cos(a * DEG) * (r + h), y = Math.sin(a * DEG) * (r + h);
        k.add(new THREE.CylinderGeometry(0.0034, 0.0034, l, 7).translate(0, l / 2, 0), C.steel, {r: [(any() - 0.5) * 0.7, 0, t - PI / 2], p: [x, y, z + w]});
      }
    }
    // Two more tongues of rubber, and spokes that hold nothing any more.
    for (const [a, l, w, z] of [[-28, 0.13, 0.13, 0.1], [96, 0.12, 0.12, 0.1]]) { bar(l, 0.016, w, C.rubber, a, -26, 0.575, z); bar(0.012, 0.018, w * 0.9, C.ash, a, -26, 0.577, z); }
    for (const [a, tilt, r, l] of [[30, -66, 0.34, 0.12], [52, -128, 0.38, 0.1], [147, -100, 0.36, 0.12]]) { bar(l, 0.009, 0.2, C.rubber, a, tilt, r, 0.06); bar(l + 0.008, 0.005, 0.18, C.steel, a, tilt, r, 0.06); }
    for (const [x, y] of [[0.104, 0.085], [-0.137, 0.018], [-0.05, -0.128]]) { k.z([[0.0055, 0.001], [0.009, 0.004], [0.017, 0.0012], [0.018, 0]], C.steel, z0 - 0.003, [x, y], 18); k.z([[0, 0], [0.0068, 0], [0, 0.002]], C.soot, z0 - 0.002, [x, y], 14); }
  }), solid());
  for (const x of o.children) if (x.isMesh && x.geometry.getAttribute('aTag')) rip(x, yaw);
  m.rotation.y = yaw; m.castShadow = true; o.add(m);
  return o;
}
/** A body that falls over: the share of a right angle for the share of the time. */
const topple = (u) => (u <= 0 ? 0 : u < 0.7 ? (u / 0.7) ** 2 : 1 - 0.075 * Math.sin(PI * (u - 0.7) / 0.3));

export default {
  id: 'tire', eye: [0.1, 0.34, 1.34], look: [0.04, -0.06, 0.2], size: 0.6, tester: null, view: 70, always: true, lamp: [0.2, 0.75, 1.35, 3.2],
  machine: {name: 'Колесо целиком', units: [], causes: []},
  keeps: true, falls: {off: 0.7},
  /** Where it asks for the ground: under the spare, before the hub, where the old wheel falls. */
  stands: [[SPARE[0], SPARE[1]], [0, 0.4], [ASIDE[0], 1.0]],
  feel: {},
  build(B) {
    const {grip} = B, {radius: R = 0.62, half: H = 0.21, yaw = 0} = B.o;
    // carrier: where it stands and leans · spin: how far it rolled · shape: bent for good
    const wheel = (bent) => {
      const carrier = B.group(), spin = B.group(carrier), shape = B.group(spin), turn = B.group(shape, null, [0, -yaw, 0]), o = B.o.wheel?.() ?? new THREE.Group();
      turn.add(o); if (bent) { shape.scale.y = FLAT; wound(o, yaw); }
      return {carrier, spin, o, turn};
    };
    const old = wheel(true), spare = wheel(false), z0 = faceOf(old.o) + 0.004;
    const nut = B.mesh('nut', (k) => {
      k.z([[0.03, 0], [0.108, 0], [0.108, 0.007], [0.1, 0.011], [0.03, 0.011]], C.steel, 0, [0, 0], 40);
      k.z([[0, 0.008], [0.094, 0.008], [0.094, 0.046], [0.084, 0.058], [0.045, 0.058], [0.04, 0.05], [0, 0.05]], C.orange, 0, [0, 0], 6);
      k.z([[0, 0], [0.034, 0], [0.034, 0.012], [0.026, 0.016], [0, 0.016]], C.gun, 0.048, [0, 0], 24);
    });
    // The key: a cup over the nut, a neck with a ring that tells the pull, a crank.
    const key = B.group(), keyM = B.mesh('key', (k) => {
      k.z([[0.098, 0.012], [0.112, 0.012], [0.112, 0.064], [0.1, 0.078], [0.036, 0.086], [0.026, 0.1], [0.026, 0.2], [0, 0.2], [0, 0.07], [0.098, 0.066], [0.098, 0.012]], C.steel, 0, [0, 0], 40);
      k.z([[0.026, 0], [0.034, 0.002], [0.034, 0.03], [0.026, 0.032]], C.graph, 0.146, [0, 0], 28);
      k.box([-0.034, -0.017, 0.188], [CRANK + 0.02, 0.017, 0.21], C.gun, 0.005);
      k.z([[0, 0], [0.012, 0], [0.012, 0.17], [0, 0.17]], C.steel, 0.2, [CRANK, 0], 16);
      k.z([[0, 0], [0.0185, 0], [0.021, 0.006], [0.0195, 0.06], [0.021, 0.12], [0.017, 0.132], [0, 0.132]], C.orange, 0.222, [CRANK, 0], 24);
      k.z([[0, 0], [0.03, 0], [0.03, 0.014], [0.024, 0.02], [0, 0.02]], C.graph, 0.206, [0, 0], 26);
    }, key);
    const glow = B.mesh('glow', (k) => k.z([[0.0345, 0], [0.037, 0.002], [0.037, 0.02], [0.0345, 0.022]], {c: 0x8fffc0, r: 0.4, g: 2.2}, 0.151, [0, 0], 28), key);
    const hold = [0, 1, 2].map(() => B.group());
    const crank = B.hand(keyM, [CRANK, 0, 0.29], 0.06);
    grip.steps.push(crank, ...hold.map((g) => B.hand(g, [0, 0, 0], 0.1)), crank);
    // The key comes from the belt and goes round: the eyes stay on the nut.
    const eyes = B.hand(B.group(B.root, [0, 0, z0 + 0.06]), [0, 0, 0], 0.07); grip.marks = [eyes, null, null, null, eyes];
    const under = [0, 0, 0], round = (phi) => Math.hypot(R * Math.sin(phi), FLAT * R * Math.cos(phi));
    let phiS = 0;
    return {
      pose(S) {
        const [n, o, r, m, t] = S.k, [gs, gh, gf] = S.y ?? [-R, -R, -R];
        // ---- the wheel in rags
        const out = part(o, 0.02, 0.34), roll = ease(line(o, 0.32, 0.7)), th = 90 * DEG * topple(line(o, 0.7, 1));
        const phi = -roll * ASIDE[0] / (R * 0.92), h = round(phi), x = ASIDE[0] * roll, z = ASIDE[1] * out;
        // On the axle it hangs by its hub; pulled off, it drops to the ground.
        const drop = line(o, 0.22, 0.34) ** 2, y0 = lerp(0, lerp(gh, gf, roll) + h, drop);
        old.carrier.position.set(x, y0 - h + h * Math.cos(th) + H * Math.sin(th), z + H - H * Math.cos(th) + h * Math.sin(th));
        old.carrier.rotation.set(th + 0.05 * (1 - out), 0.05 * Math.sin(out * PI * 3) * (1 - out), 0); old.spin.rotation.z = phi;
        old.carrier.visible = !S.gone;
        hold[0].position.set(x - 0.3, y0 + 0.4 + 0.12 * line(o, 0.72, 0.9), z + 0.1);
        // ---- the spare
        const up = part(r, 0, 0.18), go = ease(line(r, 0.15, 0.93)), lean = LEAN * (1 - up), sx = SPARE[0] * (1 - go);
        const lift = part(m, 0, 0.3), push = 1 - (1 - line(m, 0.36, 0.92)) ** 2.2, on = m > 0;
        phiS = (SPARE[0] - sx) / R + 0.05 * Math.sin(PI * line(r, 0.93, 1)) + 0.09 * Math.sin(2 * PI * part(m, 0.04, 0.4));
        const gy = lerp(gs, gh, go) + R * Math.cos(lean) + H * Math.sin(lean) * 0.6;
        spare.carrier.position.set(sx, on ? lerp(gy, 0, lift) + 0.02 * Math.sin(PI * line(m, 0.05, 0.95)) : gy, on ? lerp(NEAR, 0, push) : lerp(SPARE[1], NEAR, go));
        spare.carrier.rotation.set(-lean, 0, 0); spare.spin.rotation.z = phiS;
        const c = spare.carrier.position;
        hold[1].position.set(c.x + 0.3, c.y + 0.44, c.z + 0.1); hold[2].position.set(c.x + 0.4, c.y + 0.2, c.z + H);
        // ---- the key and its nut
        const first = t <= 0, k = first ? n : t, come = part(k, 0, 0.13), leave = first ? part(n, 0.91, 1) : part(t, 0.93, 1), at = come * (1 - leave);
        const turns = first ? 0.6 * ease(line(n, 0.16, 0.35)) ** 1.6 + 4.6 * PI * line(n, 0.35, 0.91) : -(4 * PI * line(t, 0.15, 0.66) + 66 * DEG * (1 - (1 - line(t, 0.66, 0.9)) ** 2));
        const nz = z0 + (first ? 0.052 * line(n, 0.2, 0.91) : 0.052 * (1 - line(t, 0.15, 0.66)));
        key.visible = first ? n > 0 && n < 1 : t < 1;
        key.position.set(lerp(BELT[0], 0, at), lerp(BELT[1], 0, at), lerp(BELT[2], nz, at)); key.rotation.set(0, lerp(-0.7, 0, at), turns + lerp(0.5, 0, at));
        // On its thread, or in the cup of the key.
        const home = n <= 0 || t > 0.9;
        nut.visible = home || key.visible; if (home) { nut.position.set(0, 0, z0); nut.rotation.set(0, 0, n <= 0 ? 0 : turns); } else { nut.position.copy(key.position); nut.rotation.copy(key.rotation); }
        glow.visible = t > 0.9 && t < 1;
        // Where dust comes from: under the wheel that moves.
        if (o < 1) { under[0] = x; under[1] = y0 - h + 0.05; under[2] = z + (th > 0.6 ? 0.9 : 0.1); } else { under[0] = c.x; under[1] = gh + 0.04; under[2] = c.z; }
      },
      /** The wheel that lies in the dust, for the one who keeps it after the work. */
      fallen: old.turn, under,
      smoke: [0, 0, 0.3], spark: [0, 0, 0.3],
    };
  },
};
