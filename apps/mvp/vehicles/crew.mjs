// The one who drives when the player does not (the network's trucks, the
// patrols on their way): a suit, a helmet with a dark visor in the livery's
// colours, both hands on the yoke. One figure for all machines, put together
// from the seat's, the yoke's and the pedals' own places. He is a set of
// parts that are shrunk to nothing until the page calls crew(1); his legs
// alone, crew(2), are the player's own when he looks down.
import {Matrix4, Vector3} from 'three';
import {SIGNS} from '../src/region/cars/signs.mjs';
import {bendAt} from '../src/region/cars/limb.mjs';
import {add, sub, mul, mad, cross, norm, dot} from './solid.mjs';

const {PI, cos, sin, sign, abs, min, max} = Math;

/** A trunk or a limb through rings [centre, half width, half depth, surface from here on]: `x` the way of its width, `e` 2 round … 4 square. */
function loft(s, mat, rings, {x = [1, 0, 0], seg = 12, e = 2.3, ends = [1, 1]} = {}) {
  if (!s.fine) seg = 6;
  const n = rings.length, at = rings.map((r) => r[0]), pow = (v) => sign(v) * abs(v) ** (2 / e);
  const way = at.map((_, i) => norm(sub(at[min(n - 1, i + 1)], at[max(0, i - 1)])));
  const P = rings.map(([c, a, b], i) => {
    const X = norm(mad(x, way[i], -dot(x, way[i]))), Z = cross(X, way[i]);
    return Array.from({length: seg}, (_, j) => { const w = (j + 0.5) / seg * 2 * PI; return mad(mad(c, X, a * pow(cos(w))), Z, b * pow(sin(w))); });
  });
  const N = P.map((ring, i) => ring.map((v, j) => {
    const m = norm(cross(sub(P[min(n - 1, i + 1)][j], P[max(0, i - 1)][j]), sub(ring[(j + 1) % seg], ring[(j + seg - 1) % seg])));
    return dot(m, sub(v, at[i])) < 0 ? mul(m, -1) : m;
  }));
  for (let i = 0; i + 1 < n; i++) for (let j = 0; j < seg; j++) {
    const k = (j + 1) % seg;
    s.quad(rings[i][3] ?? mat, P[i][j], P[i][k], P[i + 1][k], P[i + 1][j], N[i][j], N[i][k], N[i + 1][k], N[i + 1][j]);
  }
  for (const [on, i, g] of [[ends[0], 0, -1], [ends[1], n - 1, 1]]) if (on) {
    const d = mul(way[i], g);
    for (let j = 1; j + 1 < seg; j++) s.face(rings[i][3] ?? mat, P[i][0], P[i][j], P[i][j + 1], d, d, d);
  }
}

/** The bones of an arm and of a leg, metres. */
const ARM = [0.285, 0.275], LEG = [0.385, 0.39];

/**
 * `p` the seat's place, `eye` the driver's eye. `pedals`: their place; without
 * it the feet stand on the floor, `floor` under the seat. `wide`: how far the
 * knees go apart (the yoke's column is between them). `open`: no glass round him.
 */
export function crew(s, p, {eye, floor, pedals = null, wide = 1.3, badge = 'gear', open = false}) {
  const pads = pedals && [0.1, pedals[1] - 0.205 - p[1], pedals[2] + 0.075 - p[2]];
  const H = eye[1] - p[1] + 0.015, k = H / 0.68, sit = add(p, [0, -0.07, -0.2]), to = (v) => add(p, v);
  const grips = s.meta.grips.driver;
  s.node('legs', 'body', sit); s.node('crew', 'body', sit);
  s.node('crew_head', 'crew', to([0, H - 0.13, -0.2]));
  const arms = [-1, 1].map((g, i) => {
    const S = to([g * 0.19, 0.462 * k, -0.185]), G = add(grips[i].p, mul(norm(grips[i].b), 0.058)), pole = [g * 0.55, -0.8, 0.25];
    const E = bendAt(S, G, ...ARM, pole), up = `crew_u${i}`, fore = `crew_f${i}`, fist = `crew_h${i}`;
    s.node(up, 'crew', S); s.node(fore, 'crew', E); s.node(fist, 'yoke', grips[i].p);
    return {s: S, e: E, g: G, pole, up, fore, fist, fistAt: grips[i].p};
  });
  s.meta.crew = {bones: ARM, arms, hub: s.nodes[s.byName.yoke].pos};

  // ---- the lap and the legs: seen from the seat itself and through an open door
  if (s.fine) s.into('int', () => s.at('legs', () => {
    loft(s, 'suit', [[to([0, 0.035, -0.14]), 0.15, 0.10], [to([0, 0.085, -0.14]), 0.172, 0.122], [to([0, 0.15, -0.145]), 0.166, 0.118, 'dash'], [to([0, 0.185, -0.148]), 0.163, 0.116], [to([0, 0.187, -0.148]), 0.155, 0.108], [to([0, 0.2, -0.15]), 0.12, 0.08]], {seg: 14, e: 2.6});
    s.box('inmetal', to([0, 0.168, -0.264]), [0.05, 0.034, 0.012], 0.004);
    for (const g of [-1, 1]) {
      const hip = to([g * 0.088, 0.1, -0.15]);
      const heel = pads ? to([g * pads[0], pads[1] - 0.007, pads[2] + 0.188]) : to([g * 0.13, 0.105 - floor, -0.6]);
      const K = bendAt(hip, heel, ...LEG, [g * wide, 1, 0]), on = (a, b, t) => add(mul(a, 1 - t), mul(b, t));
      loft(s, 'suit', [[hip, 0.082, 0.084], [on(hip, K, 0.45), 0.077, 0.077], [on(hip, K, 0.86), 0.061, 0.063], [K, 0.057, 0.062], [on(K, heel, 0.14), 0.055, 0.06], [on(K, heel, 0.45), 0.053, 0.058], [on(K, heel, 0.8), 0.043, 0.047], [heel, 0.044, 0.05]], {seg: 10});
      s.lathe('stripe', [[0.052, -0.012], [0.055, -0.008], [0.055, 0.008], [0.052, 0.012]], {p: on(K, heel, 0.72), d: sub(K, heel), seg: 10, crease: 70});
      // A plate over the knee, a pocket on the thigh.
      const out = norm(sub(K, on(hip, heel, 0.5)));
      s.lathe('coat', [[0.054, 0.018], [0.057, 0.034], [0.046, 0.055], [0.02, 0.066], [0, 0.067]], {p: K, d: out, seg: 12, crease: 50});
      const m = on(hip, K, 0.5), side = norm([g, 0.25, 0]);
      s.with(frame(mad(m, side, 0.064), norm(sub(K, hip)), side), () => { s.box('suit', [0, 0, 0], [0.14, 0.074, 0.03], 0.01); s.box('dash', [0, 0.026, 0.0145], [0.14, 0.018, 0.005], 0.002); });
      // The boot.
      s.place(heel, [pads ? 38 : 0, g * -8, 0], () => {
        loft(s, 'glove', [[[0, 0.07, 0.004], 0.052, 0.058], [[0, 0.0, 0.0], 0.05, 0.06], [[0, -0.035, -0.012], 0.05, 0.075]], {seg: 10, ends: [1, 0]});
        s.prism('glove', [[0.07, -0.08], [0.066, -0.03], [-0.03, -0.018], [-0.1, -0.034], [-0.165, -0.052], [-0.185, -0.08]], -0.05, 0.05, {b: 0.012, smooth: 50});
        s.prism('grip', [[0.076, -0.1], [0.074, -0.079], [-0.187, -0.079], [-0.18, -0.1]], -0.053, 0.053, {b: 0.004});
      });
    }
  }));

  // ---- the trunk: the player sees his own chest when he looks straight down
  const ring = (y, a, b, z) => [to([0, y * k, z]), a, b];
  if (!s.fine) {
    // From afar he is seen only where there is no glass.
    if (open) s.mid(() => s.at('crew', () => {
      loft(s, 'suit', [ring(0.04, 0.17, 0.12, -0.15), ring(0.3, 0.17, 0.12, -0.16), ring(0.44, 0.2, 0.12, -0.18), ring(0.55, 0.08, 0.07, -0.19)]);
      s.lathe('coat', [[0.1, -0.13], [0.142, -0.04], [0.135, 0.075], [0, 0.155]], {p: to([0, H, -0.205]), seg: 14, crease: 80});
      s.box('glassDark', to([0, H - 0.005, -0.3]), [0.2, 0.13, 0.1], 0);
      for (const a of arms) s.tube('suit', [a.s, a.e, a.g], 0.05);
    }));
    return;
  }
  s.at('legs', () => {
    loft(s, 'suit', [ring(0.18, 0.152, 0.106, -0.15), ring(0.24, 0.158, 0.112, -0.155), ring(0.33, 0.176, 0.122, -0.163), ring(0.42, 0.184, 0.118, -0.176), ring(0.48, 0.156, 0.1, -0.184), ring(0.503, 0.118, 0.086, -0.187)], {seg: 16, e: 2.6});
    // The breastplate with a small unit, straps over the shoulders.
    s.prism('coat', [[-0.24, 0.262 * k], [-0.294, 0.262 * k], [-0.312, 0.29 * k], [-0.318, 0.36 * k], [-0.31, 0.435 * k], [-0.296, 0.458 * k], [-0.24, 0.458 * k]].map(([z, y]) => [p[2] + z, p[1] + y]), p[0] - 0.11, p[0] + 0.11, {b: 0.012, smooth: 50});
    s.box('dash', to([-0.035, 0.335 * k, -0.324]), [0.1, 0.075, 0.026], 0.008, [4, 0, 0]);
    s.box('screenOff', to([-0.05, 0.345 * k, -0.3375]), [0.05, 0.03, 0.004], 0.001, [4, 0, 0]);
    for (const [x, m] of [[-0.012, 'stripe'], [0.004, 'inmetal']]) s.box(m, to([x, 0.32 * k, -0.338]), [0.01, 0.022, 0.006], 0.002, [4, 0, 0]);
    s.sign(SIGNS[badge], to([0.066, 0.36 * k, -0.3195]), [0, 0.03, -1], [0, 1, 0], 0.045 * min(1, SIGNS[badge].h / SIGNS[badge].w * 1.3), 'inkDark');
    for (const g of [-1, 1]) s.tube('stripe', [to([g * 0.088, 0.44 * k, -0.292]), to([g * 0.096, 0.51 * k, -0.262]), to([g * 0.1, 0.527 * k, -0.18]), to([g * 0.096, 0.44 * k, -0.075])], 0.0125, {seg: 4, bend: 0.04, k: 2});
  });
  s.at('crew', () => {
    loft(s, 'suit', [ring(0.47, 0.15, 0.095, -0.184), ring(0.5, 0.128, 0.093, -0.188), ring(0.53, 0.1, 0.085, -0.19), ring(0.56, 0.085, 0.08, -0.192)], {seg: 16, e: 2.4, ends: [0, 0]});
    // The hoses of the helmet.
    for (const [x, z] of [[-0.072, -0.326], [0.0, -0.326]]) s.tube('hose', [to([x, 0.37 * k, z]), to([x * 1.25 - 0.01, 0.45 * k, -0.338]), to([x * 1.1 - 0.02, H - 0.15, -0.292])], 0.0085, {seg: 5, bend: 0.05, k: 2, caps: false});
  });

  // ---- the helmet
  s.at('crew_head', () => s.place(to([0, H, -0.205]), null, () => {
    s.cyl('dash', [0, -0.165, 0.008], [0, -0.115, 0.004], 0.092, {seg: 12, caps: false});
    s.lathe('inmetal', [[0.1, -0.148], [0.114, -0.143], [0.114, -0.126], [0.1, -0.12]], {seg: 18, crease: 40});
    s.lathe('coat', [[0.1, -0.127], [0.126, -0.106], [0.139, -0.05], [0.142, 0.02], [0.134, 0.075], [0.108, 0.118], [0.062, 0.146], [0, 0.155]], {seg: 18, crease: 60});
    const glass = [[0.1365, -0.09], [0.1455, -0.06], [0.1488, -0.01], [0.148, 0.036], [0.1405, 0.074]];
    s.lathe('glassDark', glass, {seg: 12, crease: 60, arc: [-0.215, 0.215], x: [0, 0, -1]});
    // Its frame.
    const rim = (r, y, a) => [sin(a) * r, y, -cos(a) * r], edge = 0.215 * 2 * PI;
    const loop = [];
    for (let i = 0; i <= 6; i++) loop.push(rim(0.1375, -0.0905, -edge + 2 * edge * i / 6));
    loop.push(rim(0.1465, -0.05, edge), rim(0.148, 0.03, edge));
    for (let i = 6; i >= 0; i--) loop.push(rim(0.1415, 0.0745, -edge + 2 * edge * i / 6));
    loop.push(rim(0.148, 0.03, -edge), rim(0.1465, -0.05, -edge));
    s.tube('dash', loop, 0.0065, {seg: 4, closed: true});
    for (const g of [-1, 1]) {
      s.lathe('dash', [[0.034, 0], [0.034, 0.022], [0.029, 0.028], [0.02, 0.028, 'stripe'], [0.02, 0.031, 'stripe'], [0, 0.031]], {p: [g * 0.128, -0.012, 0.03], d: [g, 0, 0], seg: 12, crease: 40});
    }
    s.prism('stripe', [[-0.09, 0.128], [-0.02, 0.157], [0.05, 0.155], [0.05, 0.14], [-0.09, 0.11]], -0.013, 0.013, {b: 0.004, smooth: 40});
  }));

  // ---- the arms: they follow the yoke (vehicle-models.mjs)
  for (const [i, a] of arms.entries()) {
    const g = i ? 1 : -1, on = (t) => add(mul(a.s, 1 - t), mul(a.e, t)), fo = (t) => add(mul(a.e, 1 - t), mul(a.g, t));
    s.at(a.up, () => {
      loft(s, 'suit', [[on(-0.06), 0.05, 0.05], [on(0.12), 0.062, 0.063], [on(0.4), 0.06, 0.06], [on(0.8), 0.05, 0.051], [on(1.02), 0.045, 0.045]], {seg: 9});
      s.lathe('coat', [[0.076, -0.046], [0.086, -0.044], [0.088, -0.01], [0.08, 0.032], [0.052, 0.064], [0, 0.077]], {p: add(on(0.09), [g * 0.006, 0.004, 0]), d: norm(add(norm(sub(a.s, a.e)), [g * 0.28, 0.12, 0])), seg: 12, crease: 50});
      s.lathe('stripe', [[0.0625, -0.014], [0.0645, -0.01], [0.0645, 0.01], [0.0625, 0.014]], {p: on(0.52), d: sub(a.e, a.s), seg: 10});
    });
    s.at(a.fore, () => {
      loft(s, 'suit', [[fo(-0.05), 0.043, 0.043], [fo(0.1), 0.05, 0.05], [fo(0.45), 0.047, 0.047], [fo(0.78), 0.037, 0.038]], {seg: 9});
      s.lathe('inmetal', [[0.036, -0.012], [0.043, -0.009], [0.043, 0.009], [0.036, 0.012]], {p: fo(0.8), d: sub(a.g, a.e), seg: 12});
      loft(s, 'glove', [[fo(0.78), 0.036, 0.036], [fo(1.02), 0.035, 0.034], [fo(1.12), 0.03, 0.03]], {seg: 9});
    });
    // The fist round the handle.
    s.at(a.fist, () => {
      const {p: G, a: A0, b: B0} = grips[i], A = norm(A0), B = norm(mad(B0, A, -dot(B0, A))), X = cross(A, B), c = mad(G, B, 0.006), at = (h, w, d) => [mad(c, A, h), w, d];
      loft(s, 'glove', [at(-0.047, 0.026, 0.03), at(-0.04, 0.034, 0.041), at(-0.012, 0.036, 0.045), at(0.018, 0.036, 0.045), at(0.04, 0.033, 0.04), at(0.047, 0.025, 0.029)], {x: X, seg: 10, e: 2.8});
      s.tube('glove', [mad(mad(G, X, -g * 0.034), B, 0.03), mad(mad(G, X, -g * 0.036), A, 0.028), mad(mad(G, X, -g * 0.02), mad(mul(A, 1), B, -0.6), 0.046)], 0.0125, {seg: 6, bend: 0.03, k: 2});
    });
  }
}
/** A frame whose x is `x` and whose z is as near to `z` as can be, at `p`. */
function frame(p, x, z) {
  const X = new Vector3(...x), Z = new Vector3(...z); Z.addScaledVector(X, -X.dot(Z)).normalize();
  return new Matrix4().makeBasis(X, new Vector3().crossVectors(Z, X), Z).setPosition(...p);
}
