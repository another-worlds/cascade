// «Шакал»: the raiders' buggy. A cage of pipes on tall paddle wheels, a long
// low muzzle with two lamps, two aerials laid back like ears, a bare motor at
// the back, panels from other people's machines (clean, but each in its own
// colour), a gun on a ring behind the driver. Numbers: data/mvp-region.json,
// vehicles.buggy. The machines that are mended by hand are part of the frame
// (places: data/mvp-nodes.json): the battery and the cooler stand in cradles
// between the side plates and the rear wheels, the drive block in a cradle at
// the stern, the gun's drive on the posts of its ring, the control unit in the
// muzzle, the steering drive under it like a lower jaw.
import {SIGNS, wheel, suspension, fender, seat, yoke, pedals, lever, lampRound, lampBar, rail, bolts, handle, towHook, bent, torn, charm, screws, rounded, rrect, ngon, mad, norm} from './parts.mjs';
import {crew} from './crew.mjs';
import {both, screenBox} from './shapes.mjs';

export const EYE = [-0.4, 1.4, -0.2];
export const GUN_EYE = [0, 2.02, 1.12];
const PIVOT = [0, 1.75, 0.6];
const WHEELS = [[-0.95, -1.35], [0.95, -1.35], [-0.95, 1.35], [0.95, 1.35]];
const R = 0.48;

export function buggy(s) {
  s.node('body', 'root', [0, 0.6, 0]);
  s.meta.eye = EYE;
  WHEELS.forEach(([x, z], i) => {
    wheel(s, i, {x, z, r: R, w: 0.28, style: 'paddle'});
    suspension(s, i, {x, z, r: R, w: 0.28, inx: 0.34, low: 0.13, high: 0.12, top: [0.46, z < 0 ? 0.98 : 1.06, z < 0 ? 0.08 : -0.06], spring: i % 2 ? 'accent' : 'cable'});
    if (z < 0) fender(s, `pivot_${i}`, {x, r: R, z, w: 0.29, a0: 35, a1: 150, mat: i ? 'patch2' : 'patch3', flare: 0});
  });
  s.at('body', () => { cage(s); muzzle(s); panels(s); motor(s); inside(s); });
  gun(s);
  meta(s);
}

/** The pipes: a floor frame, hoops over the seats, braces, the ring's posts. */
function cage(s) {
  const T = (pts, r = 0.026, mat = 'paint') => s.tube(mat, pts, r, {seg: 8, bend: 0.09, k: 3, caps: true});
  s.sides(() => {
    T([[0.34, 0.42, -1.55], [0.52, 0.42, -1.0], [0.60, 0.42, -0.5], [0.60, 0.42, 0.5], [0.40, 0.44, 1.25], [0.34, 0.5, 1.7]], 0.03, 'dark');
    // From the nose along the belt over the wheel, up the front post, over the head and down behind.
    T([[0.30, 0.62, -1.72], [0.46, 0.90, -1.25], [0.78, 1.0, -0.88], [0.66, 1.80, -0.34], [0.64, 1.86, 0.18], [0.70, 1.10, 0.62], [0.44, 0.92, 1.5]]);
    T([[0.78, 1.0, -0.88], [0.78, 0.94, 0.1], [0.70, 1.10, 0.62]]);
    T([[0.60, 0.42, -0.5], [0.78, 1.0, -0.88]], 0.022); T([[0.55, 0.43, 0.88], [0.70, 1.09, 0.64]], 0.022);
    s.small(() => { T([[0.60, 0.42, -0.5], [0.78, 0.94, 0.1]], 0.018, 'dark'); T([[0.44, 0.92, 1.5], [0.34, 0.5, 1.7]], 0.022); T([[0.70, 1.10, 0.62], [0.42, 0.46, 1.2]], 0.02, 'dark'); });
    // Posts of the gun's ring.
    T([[0.684, 1.30, 0.504], [0.30, 1.51, 0.36]], 0.022, 'dark'); T([[0.46, 0.94, 1.34], [0.28, 1.52, 1.09]], 0.022, 'dark');
    // The cradle of the battery (right) and of the cooler (left): a tray on the floor's pipe, two uprights to the belt.
    s.span('dark', [0.46, 0.452, 0.246], [0.756, 0.467, 0.694], 0.004);
    for (const [z, y] of [[0.240, 0.962], [0.700, 1.050]]) { s.span('dark', [0.700, 0.452, z - 0.008], [0.752, y, z + 0.008], 0.004); }
    s.small(() => { for (const [z, y] of [[0.240, 0.952], [0.700, 1.040]]) s.box('steel', [0.728, y, z], [0.06, 0.030, 0.034], 0.005); });
  });
  for (const [y, z, w] of [[1.80, -0.34, 0.66], [1.86, 0.18, 0.64], [0.985, -0.88, 0.76], [0.42, -0.5, 0.6], [0.42, 0.5, 0.6], [0.44, 1.25, 0.4]]) s.tube(z === -0.88 ? 'dark' : 'paint', [[-w, y, z], [w, y, z]], 0.024, {seg: 8, caps: false});
  s.box('steel', [0, 0.40, -0.05], [1.14, 0.014, 1.2], 0);
  s.box('dark', [0, 0.43, -1.1], [0.72, 0.05, 0.9], 0.01);
  // The ears: aerials laid back.
  s.sides(() => { s.tube('dark', [[0.5, 1.86, 0.14], [0.66, 2.16, 0.30], [0.80, 2.42, 0.62]], (t) => 0.018 - 0.012 * t, {seg: 7, bend: 0.12, k: 3}); s.small(() => s.lathe('accent', [[0.02, 0], [0.026, 0.05], [0, 0.12]], {p: [0.79, 2.4, 0.59], d: [0.4, 0.7, 0.8], seg: 8})); });
}

/** The jackal's head: a narrow wedge with two round eyes. */
function muzzle(s) {
  const f = (z) => { const t = (z + 1.95) / 1.09; return 0.17 + 0.30 * t; };
  const up = [[-1.95, 0.70], [-1.80, 0.80], [-1.25, 0.93], [-0.86, 0.985]], low = [[-0.86, 0.60], [-1.6, 0.52], [-1.95, 0.60]];
  const P = [...up, ...low], F = [];
  for (const g of [-1, 1]) F.push({p: P.map(([z, y]) => [g * f(z), y, z]), mat: g < 0 ? 'paint' : 'patch2', out: [g, 0, 0]});
  const strip = (i, mat, out) => { const [z, y] = P[i], [z2, y2] = P[(i + 1) % P.length]; F.push({p: [[-f(z), y, z], [f(z), y, z], [f(z2), y2, z2], [-f(z2), y2, z2]], mat, out}); };
  strip(4, 'dark', [0, -1, 0]); strip(5, 'dark', [0, -1, 0]); strip(6, 'dark', [0, 0, -1]); strip(0, 'paint', [0, 1, -1]);
  s.hull(F, {b: 0.014, t: 0.018, smooth: 12, inner: 'dark'});
  // The deck before the driver: the control unit lies in it; the lid of the muzzle begins where it ends.
  const dk = 0.055 / 0.39, up8 = norm([0, 1, -dk]), on = (x, z, l = 0) => mad([x, 0.944 + (z + 1.25) * dk, z], up8, l), AT = -1.055, wd = (z) => f(z) + 0.012;
  s.panel('paint', [on(-wd(-0.862), -0.862), on(wd(-0.862), -0.862), on(wd(-1.247), -1.247), on(-wd(-1.247), -1.247)], {out: up8, t: 0.014, b: 0.004, inner: 'dark', holes: [ngon(0.157, AT, 0.1665, 36).map(([x, z]) => on(x, z)), rrect(-0.157 - 0.1200, AT - 0.1535, -0.157 + 0.1200, AT + 0.1250, 0.010, 1).map(([x, z]) => on(x, z))]});
  for (const g of [-1, 1]) s.panel(g < 0 ? 'paint' : 'patch2', [on(g * wd(-0.862), -0.862, -0.001), on(g * wd(-1.247), -1.247, -0.001), on(g * wd(-1.247), -1.247, -0.04), on(g * wd(-0.862), -0.862, -0.04)], {out: [g, 0, 0], t: 0.010, b: 0.002});
  s.small(() => bolts(s, 'steel', [[-0.40, -0.885], [0.40, -0.885], [-0.335, -1.225], [0.335, -1.225]].map(([x, z]) => on(x, z)), up8, 0.010));
  s.node('hood', 'body', [0, 0.935, -1.25]);
  (s.meta.doors ??= {}).hood = {node: 'hood', axis: [1, 0, 0], deg: 60};
  s.at('hood', () => {
    const q = (g, i) => [g * (f(up[i][0]) + 0.012), up[i][1] + 0.014, up[i][0]];
    s.hull([1].map((i) => ({p: [q(-1, i), q(1, i), q(1, i + 1), q(-1, i + 1)], mat: 'patch3', out: [0, 1, 0]})).concat(both({p: [q(1, 1), q(1, 2), [q(1, 2)[0], q(1, 2)[1] - 0.04, q(1, 2)[2]], [q(1, 1)[0], q(1, 1)[1] - 0.03, q(1, 1)[2]]], mat: 'paint', out: [1, 0, 0]})), {b: 0.01, t: 0.012, smooth: 12, inner: 'dark'});
    s.small(() => {
      const n1 = norm([0, 1, -0.24]);
      s.sign(SIGNS.jackal, [0, 0.885, -1.53], n1, [0, -0.24, -1].map((v) => v), 0.2, 'inkDark');
      bolts(s, 'steel', [[-0.24, 0.872, -1.66], [0.24, 0.872, -1.66], [-0.32, 0.945, -1.3], [0.32, 0.945, -1.3]], n1, 0.012);
      handle(s, [0, 0.845, -1.74], n1, {w: 0.1});
    });
  });
  // Teeth of light: two eyes and a grin under them.
  for (const g of [-1, 1]) lampRound(s, g < 0 ? 'headL' : 'headR', [g * 0.36, 0.86, -1.62], [0, 0.02, -1], 0.082, {bezel: g < 0 ? 'dark' : 'patch1'});
  s.small(() => { for (const g of [-1, 1]) s.tube('dark', [[g * 0.36, 0.84, -1.54], [g * 0.25, 0.8, -1.5]], 0.018, {seg: 7}); });
  // The lower jaw: a bar over the steering drive, a bar under it, two cheeks that carry both.
  s.tube('dark', [[-0.52, 0.66, -1.70], [-0.520, 0.614, -2.03], [0.520, 0.614, -2.03], [0.52, 0.66, -1.70]], 0.027, {seg: 8, bend: 0.06, k: 3});
  s.tube('dark', [[-0.50, 0.42, -1.62], [-0.520, 0.355, -1.95], [0.520, 0.355, -1.95], [0.50, 0.42, -1.62]], 0.022, {seg: 8, bend: 0.06, k: 3});
  for (const g of [-1, 1]) { s.prism('dark', [[-2.02, 0.44], [-2.05, 0.56], [-2.03, 0.62], [-1.86, 0.63], [-1.82, 0.40], [-1.95, 0.36]], g * 0.520, g * 0.536, {b: 0.003}); s.tube('dark', [[g * 0.34, 0.42, -1.52], [g * 0.515, 0.44, -1.84]], 0.022, {seg: 8, caps: false}); }
  s.box('black', [0, 0.475, -1.872], [1.038, 0.205, 0.010], 0);
  s.tube('dark', [[-0.24, 0.60, -2.02], [-0.16, 0.86, -1.97], [0.16, 0.86, -1.97], [0.24, 0.60, -2.02]], 0.022, {seg: 8, bend: 0.06, k: 2});
  s.small(() => { for (const g of [-1, 1]) { s.box('marker', [g * 0.40, 0.614, -2.058], [0.05, 0.026, 0.012], 0.003); s.box('dark', [g * 0.14, 0.72, -1.36], [0.2, 0.14, 0.2], 0.010); } towHook(s, [0.32, 0.36, -1.95], -1); });
}

/** Skins from other machines: no two alike. */
function panels(s) {
  const side = (g, pts, mat, x = 0.735, o = {}) => s.panel(mat, rounded(pts, 0.04, 2).map(([z, y]) => [g * (x + (y - 0.6) * 0.1), y, z]), {out: [g, -0.1, 0], t: 0.016, lift: 0.016, b: 0.007, ...o});
  const Q = (g, z, y) => [g * (0.7512 + (y - 0.6) * 0.1), y, z], row = (g, a, b, mat = 'inkDark') => s.small(() => screws(s, Q(g, ...a), Q(g, ...b), [g, -0.1, 0], 0.024, mat));
  // The rust one hangs by its front corner after a blow.
  bent(s, 'bent_panel', [-0.76, 0.86, -0.80], [1, 0, 0.2], 13, () => {
    side(-1, [[-0.80, 0.50], [-0.86, 0.90], [-0.02, 0.86], [0.02, 0.46]], 'patch1');
    s.small(() => {
      s.sign(SIGNS.shakal, [-0.7635, 0.72, -0.44], [-1, -0.1, 0], [0, 1, 0], 0.13, 'accent'); row(-1, [-0.72, 0.858], [-0.12, 0.832]); row(-1, [-0.68, 0.53], [-0.10, 0.50]);
      bolts(s, 'steel', [[-0.76, 0.54], [-0.80, 0.86], [-0.06, 0.82], [-0.03, 0.50]].map(([z, y]) => [-(0.751 + (y - 0.6) * 0.1), y, z]), [-1, 0, 0], 0.012);
    });
  });
  side(-1, [[0.06, 0.46], [0.02, 0.86], [0.226, 0.915], [0.226, 0.48]], 'patch4');
  s.small(() => { const c = Q(-1, 0.132, 0.685), n = [-1, -0.1, 0], up = norm([0.1, 1, 0.045]); s.sign(SIGNS.solid, c, n, up, 0.19, 'ink', 230 / 300); s.sign(SIGNS.wanted, c, n, up, 0.19, 'inkDark'); });
  row(1, [-0.72, 0.858], [-0.02, 0.832]); row(1, [-0.68, 0.53], [0.02, 0.50]);
  side(1, [[-0.80, 0.50], [-0.86, 0.90], [0.10, 0.86], [0.10, 0.46]], 'patch3'); side(1, [[0.14, 0.46], [0.14, 0.87], [0.226, 0.90], [0.226, 0.48]], 'paint');
  s.small(() => {
    s.sign(SIGNS.num9, [0.7615, 0.70, -0.5], [1, -0.1, 0], [0, 1, 0], 0.26, 'inkDark');
    for (const g of [-1, 1]) bolts(s, 'steel', [...(g > 0 ? [[-0.76, 0.54], [-0.80, 0.86], [-0.06, 0.82], [-0.03, 0.50]] : []), ...(g > 0 ? [[0.183, 0.53], [0.183, 0.84]] : [[0.10, 0.51], [0.17, 0.86]])].map(([z, y]) => [g * (0.751 + (y - 0.6) * 0.1), y, z]), [g, 0, 0], 0.012);
    // A cloth of straps for a roof: two plates and a net between.
    s.panel('patch2', rounded([[-0.5, -0.24], [0.02, -0.24], [0.02, 0.13], [-0.5, 0.13]], 0.05, 2).map(([x, z]) => [x, 1.868 + (z - 0.18) * 0.125, z]), {out: [0, 1, 0], t: 0.014, lift: 0.014, b: 0.006});
    for (let k = 0; k < 4; k++) s.tube('accent', [[0.10 + k * 0.12, 1.81, -0.30], [0.10 + k * 0.12, 1.872, 0.18]], 0.009, {seg: 5, caps: false});
    for (let k = 0; k < 3; k++) s.tube('accent', [[0.04, 1.825 + k * 0.016, -0.18 + k * 0.13], [0.55, 1.825 + k * 0.016, -0.18 + k * 0.13]], 0.009, {seg: 5, caps: false});
    // Work lamps on the front hoop.
    for (const x of [-0.3, 0.3]) lampBar(s, 'work', [x, 1.865, -0.32], [0, 0, -1], 0.2, 0.06, {deep: 0.05});
    s.box('dark', [0, 1.86, -0.29], [0.9, 0.02, 0.03], 0.004);
    s.lathe('beacon', [[0.03, 0], [0.03, 0.045], [0.024, 0.06], [0.012, 0.068], [0, 0.07]], {p: [0.44, 1.885, 0.18], d: [0, 1, 0], seg: 18, crease: 60});
  });
}

/** The bare works at the back: motor, cooler, battery, a crate net, tail lamps. */
function motor(s) {
  s.box('dark', [0, 0.52, 1.1], [0.84, 0.06, 1.0], 0.014);
  s.cyl('steel', [-0.24, 0.74, 1.2], [0.24, 0.74, 1.2], 0.17, {seg: 20, b: 0.02});
  s.small(() => {
    for (let k = 0; k < 7; k++) s.lathe('dark', [[0.16, -0.008], [0.19, -0.006], [0.19, 0.006], [0.16, 0.008]], {p: [-0.18 + k * 0.06, 0.74, 1.2], d: [1, 0, 0], seg: 18});
    s.box('warm', [0, 0.94, 1.2], [0.2, 0.06, 0.18], 0.014); 
    for (const x of [-0.2, -0.07, 0.07, 0.2]) s.tube('warm', [[x, 0.86, 1.30], [x, 1.04, 1.38], [x, 1.085, 1.70]], 0.018, {seg: 7, bend: 0.07, k: 2, caps: false});
    for (let k = 0; k < 13; k++) s.box('metal', [-0.36 + k * 0.06, 1.128, 1.60], [0.007, 0.05, 0.30], 0, [-7, 0, 0]);
  });
  s.box('dark', [0, 1.098, 1.60], [0.80, 0.016, 0.33], 0.004, [-7, 0, 0]);
  s.sides(() => s.tube('dark', [[0.385, 1.10, 1.62], [0.40, 0.92, 1.48]], 0.014, {seg: 6, caps: false}));
  torn(s, 'motor', [0.10, 0.74, 1.87], [0, 0.2, 1], 0.26);
  torn(s, 'battery', [0.76, 0.66, 0.60], [1, 0, 0], 0.24);
  torn(s, 'cooler', [-0.76, 0.70, 0.42], [-1, 0, 0], 0.24);
  torn(s, 'computer', [0.36, 0.90, -1.2], [1, 0, 0], 0.22);
  // Two canisters on the rails before the rear wheels' arms, each from another machine; cables and a hose from the cradles to the motor.
  for (const g of [-1, 1]) {
    s.box(g > 0 ? 'patch4' : 'patch3', [g * 0.53, 0.72, 0.98], [0.15, 0.28, 0.30], 0.020);
    s.small(() => { rail(s, 'metal', [g * 0.53, 0.86, 0.91], [g * 0.53, 0.86, 1.05], [0, 0.045, 0], {r: 0.010}); s.box('dark', [g * 0.608, 0.72, 0.98], [0.006, 0.05, 0.31], 0.001); s.lathe('dark', [[0.022, 0], [0.022, 0.022], [0, 0.026]], {p: [g * 0.53, 0.86, 0.865], d: [0, 1, 0], seg: 12}); });
  }
  s.small(() => {
    s.tube('cable', [[0.52, 0.80, 0.56], [0.44, 0.92, 0.86], [0.2, 0.92, 1.14]], 0.014, {seg: 6, bend: 0.08, k: 3}); s.tube('cable', [[0.50, 0.60, 0.40], [0.40, 0.54, 0.4], [0.2, 0.5, 0.3]], 0.012, {seg: 6, bend: 0.08, k: 3});
    for (const y of [0.58, 0.82]) s.tube('hose', [[-0.62, y, 0.47], [-0.46, y + 0.02, 0.62], [-0.38, y, 0.92], [-0.2, y, 1.14]], 0.018, {seg: 6, bend: 0.08, k: 3});
  });
  // The stern: a cradle for the drive block between the lamps, a bar under it.
  s.tube('dark', [[-0.62, 0.62, 1.62], [-0.5, 0.535, 1.875], [0.5, 0.535, 1.875], [0.62, 0.62, 1.62]], 0.026, {seg: 8, bend: 0.1, k: 3});
  s.span('dark', [-0.345, 0.905, 1.735], [0.345, 0.920, 1.872], 0.004); s.span('dark', [-0.345, 0.560, 1.735], [0.345, 0.574, 1.872], 0.004); for (const g of [-1, 1]) s.span('dark', [g * 0.328, 0.560, 1.735], [g * 0.345, 0.920, 1.872], 0.004);
  s.sides(() => { s.tube('dark', [[0.336, 0.900, 1.76], [0.44, 0.92, 1.5]], 0.018, {seg: 7, caps: false}); s.tube('dark', [[0.336, 0.580, 1.76], [0.34, 0.50, 1.7]], 0.018, {seg: 7, caps: false}); });
  s.box('black', [0, 0.74, 1.722], [0.65, 0.33, 0.008], 0);
  lampBar(s, 'tailL', [-0.45, 0.74, 1.84], [0, 0, 1], 0.14, 0.05, {cells: 2}); lampRound(s, 'tailR', [0.45, 0.75, 1.83], [0, 0, 1], 0.045, {bezel: 'patch3'});
  s.small(() => { for (const g of [-1, 1]) s.tube('dark', [[g * 0.345, 0.74, 1.80], [g * 0.42, 0.74, 1.80]], 0.012, {seg: 6, caps: false}); towHook(s, [0, 0.52, 1.88], 1); s.sign(SIGNS.jackal, [0, 1.122, 1.768], [0, 0, 1], [0, 1, 0], 0.045, 'accent'); s.box('reverse', [0.29, 0.535, 1.903], [0.06, 0.03, 0.01], 0.002); });
}

/** The driver's place: a bar with two mismatched screens, a yoke, bare pedals. */
function inside(s) {
  s.into('int', () => {
    s.box('grip', [-0.4, 0.415, -0.6], [0.44, 0.012, 0.5], 0);
    // The dash is a beam on the cross pipe with boxes on it.
    s.prism('dash', rounded([[-0.866, 0.95], [-0.856, 0.998], [-0.81, 0.975], [-0.79, 0.90], [-0.85, 0.84], [-0.866, 0.88]], [0.004, 0.012, 0.02, 0.02, 0.01, 0.004], 2), -0.70, 0.70, {b: 0.014, smooth: 40});
    s.small(() => {
      s.box('patch2', [0.42, 0.945, -0.795], [0.26, 0.052, 0.016], 0.004, [-8, 0, 0]); rail(s, 'inmetal', [0.24, 0.895, -0.80], [0.56, 0.895, -0.80], [0, -0.01, 0.06], {r: 0.012});
      for (const x of [0.31, 0.42, 0.53]) s.lathe('dashLamp', [[0.02, 0.0], [0.02, 0.006], [0, 0.008]], {p: [x, 0.947, -0.788], d: [0, 0.14, 1], seg: 12});
      s.prism('dash', rounded([[-0.72, 0.44], [-0.70, 0.74], [-0.2, 0.70], [0.1, 0.70], [0.14, 0.44]], [0, 0.04, 0.04, 0.04, 0], 2), -0.09, 0.09, {b: 0.016, smooth: 40});
      s.tube('cable', [[-0.1, 1.0, -0.82], [0.05, 1.08, -0.80], [0.16, 1.0, -0.78]], 0.009, {seg: 6, bend: 0.06, k: 3, caps: false}); s.tube('hose', [[-0.72, 0.93, -0.74], [-0.66, 0.8, -0.72], [-0.62, 0.55, -0.70]], 0.012, {seg: 6, bend: 0.06, k: 2, caps: false});
      s.box('seat2', [0.44, 1.03, -0.86], [0.1, 0.07, 0.06], 0.02); // a mascot's box
      s.sign(SIGNS.jackal, [0.44, 1.035, -0.8295], [0, 0, 1], [0, 1, 0], 0.05, 'inkDark');
    });
    screenBox(s, 'main', {eye: EYE, az: 0, el: -28, d: 0.66, w: 0.55, h: 0.174, hood: 0.045, rim: 0.02, chin: ['swLight', 'swEngine', 'swBrake', 'swWarn']});
    screenBox(s, 'side', {eye: EYE, az: 37, el: -24, d: 0.76, w: 0.25, h: 0.167, hood: 0.0, rim: 0.022, turn: 0.75, mat: 'patch4'});
    lever(s, 'gear', [0.0, 0.725, -0.42], [0.0, 0.90, -0.44], {deg: -24, knob: 'inaccent', r: 0.026}); lever(s, 'hand', [0.06, 0.70, -0.22], [0.06, 0.80, -0.35], {deg: 34, r: 0.017});
  });
  charm(s, [0.0, 0.994, -0.846], 0.175, ([x, y, z]) => {
    const P = ([a, b, c]) => [x + a * 0.038, y + b * 0.038, z + c * 0.038];
    // The skull, the muzzle to the driver, two ears, eyes.
    s.hull([
      {p: [[-0.8, 0, -0.8], [0.8, 0, -0.8], [0.6, 1.3, -0.7], [-0.6, 1.3, -0.7]], out: [0, 0, -1]}, {p: [[-0.6, 1.3, -0.7], [0.6, 1.3, -0.7], [0.6, 1.2, 0.3], [-0.6, 1.2, 0.3]], out: [0, 1, 0]},
      {p: [[-0.6, 1.2, 0.3], [0.6, 1.2, 0.3], [0.25, 0.5, 1.5], [-0.25, 0.5, 1.5]], out: [0, 1, 1]}, {p: [[-0.25, 0.5, 1.5], [0.25, 0.5, 1.5], [0.25, 0.1, 1.5], [-0.25, 0.1, 1.5]], out: [0, 0, 1]},
      {p: [[-0.8, 0, -0.8], [0.8, 0, -0.8], [0.25, 0.1, 1.5], [-0.25, 0.1, 1.5]], out: [0, -1, 0]},
      ...both({p: [[0.8, 0, -0.8], [0.6, 1.3, -0.7], [0.6, 1.2, 0.3], [0.25, 0.5, 1.5], [0.25, 0.1, 1.5]], out: [1, 0, 0]}),
    ].map((f) => ({...f, p: f.p.map(P), mat: 'seat2'})), {b: 0.002});
    for (const g of [-1, 1]) {
      s.hull([[[0.15, 1.2, -0.5], [0.65, 1.2, -0.5], [0.55, 2.5, -0.6]], [[0.15, 1.2, -0.5], [0.4, 1.2, 0.0], [0.55, 2.5, -0.6]], [[0.65, 1.2, -0.5], [0.4, 1.2, 0.0], [0.55, 2.5, -0.6]]].map((p, i) => ({p: p.map(([a, b, c]) => P([a * g, b, c])), mat: 'dash', out: [[0, 0, -1], [-g, 0, 0.5], [g, 0, 0.5]][i]})), {b: 0});
      s.lathe('inaccent', [[0.006, 0], [0.004, 0.003], [0, 0.004]], {p: P([g * 0.36, 0.86, 0.95]), d: [g * 0.4, 0.5, 1], seg: 8});
    }
    s.box('grip', P([0, 0.45, 1.52]), [0.014, 0.01, 0.008], 0.002);
  }, true);
  seat(s, [-0.4, 0.72, 0.06], {w: 0.48, d: 0.46, h: 0.58, base: 0.28, tilt: 16}); seat(s, [0.4, 0.72, 0.06], {w: 0.48, d: 0.46, h: 0.58, base: 0.28, tilt: 16, accent: 'accent'});
  yoke(s, [-0.4, 0.968, -0.54], {tilt: 30, w: 0.35, column: 0.24, badge: 'jackal'}); pedals(s, [-0.4, 0.80, -0.86]);
  crew(s, [-0.4, 0.72, 0.06], {eye: EYE, floor: 0.28, pedals: [-0.4, 0.80, -0.86], badge: 'jackal', open: true});
}

/** The gun on its ring: a shield of two plates, grips, a sight. */
function gun(s) {
  const [px, py, pz] = PIVOT;
  s.node('yaw', 'body', PIVOT); s.node('pitch', 'yaw', PIVOT); s.node('recoil', 'pitch', PIVOT);
  s.meta.turret = {yaw: 'yaw', pitch: 'pitch', recoil: 'recoil', muzzle: [0, py, pz - 1.0], back: 0.07, flash: 0.75};
  s.at('body', () => { s.lathe('dark', [[0.40, 1.50], [0.40, 1.55], [0.33, 1.55], [0.33, 1.50], [0.40, 1.50]], {p: [px, 0, pz + 0.12], d: [0, 1, 0], seg: 24}); s.box('steel', [0, 0.98, 1.0], [0.6, 0.02, 0.5], 0.004); });
  s.at('yaw', () => {
    s.cyl('dark', [0, 1.50, pz], [0, py - 0.06, pz], 0.05, {seg: 12}); s.box('dark', [0, 1.55, pz + 0.12], [0.72, 0.03, 0.08], 0.006);
    for (const g of [-1, 1]) s.box('dark', [g * 0.085, py - 0.01, pz], [0.03, 0.16, 0.12], 0.008);
  });
  s.at('pitch', () => {
    s.box('dark', [0, py, pz - 0.06], [0.13, 0.14, 0.52], 0.016); s.cyl('steel', [-0.11, py, pz], [0.11, py, pz], 0.024, {seg: 10});
    // The shield: one plate rust, one green.
    s.panel('patch1', rounded([[-0.36, -0.16], [-0.09, -0.16], [-0.09, 0.02], [-0.05, 0.2], [-0.30, 0.2]], 0.03, 2).map(([x, y]) => [x, py + y, pz - 0.36 + Math.abs(x) * 0.3]), {out: [-0.3, 0, -1], t: 0.016, b: 0.006});
    // What the gunner has written on their backs.
    s.sign(SIGNS.tally, [-0.215, py - 0.015, pz - 0.2787], [0.287, 0, 0.958], [0, 1, 0], 0.062, 'inkDark'); s.sign(SIGNS.jokeBuggy, [0.205, py + 0.052, pz - 0.2817], [-0.287, 0, 0.958], [0, 1, 0], 0.042, 'ink');
    s.panel('patch4', rounded([[0.36, -0.16], [0.09, -0.16], [0.09, 0.02], [0.05, 0.2], [0.30, 0.2]], 0.03, 2).map(([x, y]) => [x, py + y, pz - 0.36 + Math.abs(x) * 0.3]), {out: [0.3, 0, -1], t: 0.016, b: 0.006});
    s.small(() => {
      s.panel('patch2', rounded([[-0.052, -0.30], [0.052, -0.30], [0.052, 0.16], [-0.052, 0.16]], 0.012, 2).map(([x, z]) => [x, py + 0.07, pz + z]), {out: [0, 1, 0], t: 0.016, lift: 0.016, b: 0.005, back: false});
      bolts(s, 'steel', [[-0.038, py + 0.086, pz - 0.27], [0.038, py + 0.086, pz - 0.27], [-0.038, py + 0.086, pz + 0.13], [0.038, py + 0.086, pz + 0.13]], [0, 1, 0], 0.006, 0.005); s.sign(SIGNS.num9, [0, py + 0.0865, pz + 0.012], [0, 1, 0], [0, 0, -1], 0.08, 'ink');
      for (let k = 0; k < 3; k++) s.box('accent', [0, py + 0.0875, pz + 0.072 + k * 0.02], [0.07, 0.003, 0.009], 0);
      s.tube('steel', [[-0.065, py + 0.03, pz - 0.1], [-0.12, py + 0.03, pz - 0.1]], 0.009, {seg: 7}); s.lathe('patch1', [[0.01, 0], [0.016, 0.008], [0.016, 0.026], [0, 0.03]], {p: [-0.115, py + 0.03, pz - 0.1], d: [-1, 0, 0], seg: 10});
      s.box('patch3', [0.15, py - 0.02, pz - 0.02], [0.15, 0.17, 0.24], 0.014); s.sign(SIGNS.ammo, [0.2255, py - 0.02, pz - 0.02], [1, 0, 0], [0, 1, 0], 0.03, 'inkDark');
      // The belt's way from the box into the gun.
      s.lathe('steel', [[0.024, -0.006], [0.033, -0.004], [0.033, 0.006], [0.024, 0.009]], {p: [0.142, py + 0.066, pz - 0.03], d: [0, 1, 0], seg: 12});
      s.tube('dark', [[0.142, py + 0.03, pz - 0.03], [0.142, py + 0.105, pz - 0.035], [0.05, py + 0.075, pz - 0.085]], 0.022, {seg: 12, bend: 0.042, k: 5});
    });
    (s.meta.grips ??= {}).gunner = [-1, 1].map((g) => ({node: 'pitch', p: [g * 0.171, py + 0.042, pz + 0.157], a: [g * -0.007, 0.145, -0.043], b: [g * 0.24, 0, 0.97], r: 0.021}));
    s.into('int', () => {
      for (const g of [-1, 1]) {
        s.tube('steel', [[0, py - 0.03, pz + 0.17], [g * 0.10, py - 0.03, pz + 0.17], [g * 0.172, py - 0.04, pz + 0.182]], 0.012, {seg: 8, bend: 0.03, k: 3});
        s.tube('grip', [[g * 0.174, py - 0.058, pz + 0.186], [g * 0.171, py + 0.03, pz + 0.161], [g * 0.166, py + 0.104, pz + 0.138]], (t) => 0.0185 + 0.003 * Math.sin(t * Math.PI), {seg: 12, bend: 0.05, k: 4});
        s.small(() => { s.lathe('dash', [[0.0205, 0], [0.0205, 0.011], [0.014, 0.019], [0, 0.021]], {p: [g * 0.1665, py + 0.098, pz + 0.140], d: [0, 0.96, -0.28], seg: 12, crease: 60}); s.box('inaccent', [g * 0.148, py + 0.088, pz + 0.147], [0.016, 0.016, 0.02], 0.004); });
      }
      const d = 0.58, w = 0.44, h = 0.27, c = [0, GUN_EYE[1], GUN_EYE[2] - d];
      s.small(() => {
        s.panel('patch2', rrect(-w / 2 - 0.016, -h / 2 - 0.016, w / 2 + 0.016, h / 2 + 0.016, 0.02, 2).map(([x, y]) => [x, c[1] + y, c[2]]), {out: [0, 0, 1], t: 0.014, lift: 0.007, b: 0.003, holes: [rrect(-w / 2, -h / 2, w / 2, h / 2, 0.012, 2).map(([x, y]) => [x, c[1] + y, c[2]])]});
        s.into('glass', () => s.quad('glass', [w / 2, c[1] - h / 2, c[2]], [-w / 2, c[1] - h / 2, c[2]], [-w / 2, c[1] + h / 2, c[2]], [w / 2, c[1] + h / 2, c[2]], [0, 0, -1]));
        s.box('dash', [0, c[1] - h / 2 - 0.045, c[2]], [0.03, 0.1, 0.02], 0.004);
      });
      s.screen('sight', [c[0], c[1], c[2] + 0.004], [0, 0, 1], [0, 1, 0], w, h);
    });
  });
  s.at('recoil', () => {
    for (const [x, y] of [[0, 0.026], [-0.024, -0.016], [0.024, -0.016]]) s.cyl('heat', [x, py + y, pz - 0.30], [x, py + y, pz - 0.94], 0.015, {seg: 8});
    for (const z of [0.42, 0.62, 0.82]) s.lathe('dark', [[0.03, -0.014], [0.058, -0.012], [0.058, 0.012], [0.03, 0.014]], {p: [0, py, pz - z], d: [0, 0, -1], seg: 12});
    s.lathe('dark', [[0.05, 0], [0.062, 0.01], [0.062, 0.06], [0.04, 0.07], [0.036, 0.02]], {p: [0, py, pz - 0.93], d: [0, 0, -1], seg: 14});
  });
}

function meta(s) {
  Object.assign(s.meta, {
    steer: 35, settle: 0.1,
    seats: [{id: 'driver', eye: EYE, look: -8}, {id: 'gunner', eye: GUN_EYE, look: 0, node: 'yaw'}],
    colliders: [
      {min: [-0.7, 0.4, -0.9], max: [0.7, 1.05, 0.65], kind: 'body'}, {min: [-0.45, 0.45, -1.95], max: [0.45, 0.98, -0.9], kind: 'body'}, {min: [-0.65, 0.45, 0.65], max: [0.65, 1.0, 1.85], kind: 'body'}, {min: [-0.6, 1.75, -0.32], max: [0.6, 1.9, 0.2], kind: 'body'},
      ...WHEELS.map(([x, z]) => ({min: [x - 0.15, 0, z - 0.48], max: [x + 0.15, 0.96, z + 0.48], kind: 'body'})),
    ],
    parts: {
      wheel_fl: {center: [-1.1, R, -1.35], normal: [-1, 0, 0], node: 'pivot_0'}, wheel_fr: {center: [1.1, R, -1.35], normal: [1, 0, 0], node: 'pivot_1'},
      wheel_rl: {center: [-1.1, R, 1.35], normal: [-1, 0, 0], node: 'pivot_2'}, wheel_rr: {center: [1.1, R, 1.35], normal: [1, 0, 0], node: 'pivot_3'},
      battery: {center: [0.77, 0.70, 0.47], normal: [1, 0, 0], node: 'body'}, cooler: {center: [-0.77, 0.69, 0.47], normal: [-1, 0, 0], node: 'body'},
      motor: {center: [0, 0.74, 1.87], normal: [0, 0, 1], node: 'body'}, computer: {center: [0, 0.97, -1.055], normal: [0, 1, 0], node: 'body'},
    },
    anchors: {smoke: [0, 0.98, 1.25], dust: WHEELS.map(([x, z]) => [x, 0.05, z + 0.46]), tow: [0, 0.6, 1.98], charge: [0.77, 0.70, 0.47], plate: [0, 0.76, 1.85]},
    crateSlots: [],
    halos: [
      {p: [-0.36, 0.86, -1.66], d: [0, 0, -1], lamp: 'headL', size: 0.55}, {p: [0.36, 0.86, -1.66], d: [0, 0, -1], lamp: 'headR', size: 0.55},
      {p: [-0.45, 0.74, 1.86], d: [0, 0, 1], lamp: 'tailL', size: 0.26}, {p: [0.45, 0.75, 1.86], d: [0, 0, 1], lamp: 'tailR', size: 0.26},
      {p: [0.44, 1.93, 0.18], d: [0, 1, 0], lamp: 'beacon', size: 0.6, all: true}, {p: [-0.3, 1.865, -0.36], d: [0, 0, -1], lamp: 'work', size: 0.5}, {p: [0.3, 1.865, -0.36], d: [0, 0, -1], lamp: 'work', size: 0.5},
    ],
    spot: {pos: [0, 0.9, -1.9], target: [0, -0.4, -16]}, work: [0, 1.9, -0.6],
    dents: [[0.3, 0.92, -1.4, 0.26], [-0.70, 0.7, -0.4, 0.28], [0.70, 0.7, -0.3, 0.28], [-0.2, 0.75, -1.9, 0.2], [0.62, 0.8, 0.9, 0.2], [-0.3, 1.85, 0.0, 0.26], [0.0, 0.76, 1.84, 0.2], [-0.68, 0.76, 0.3, 0.24]],
    sparks: [[0, 0.98, 1.2], [0.6, 0.9, 1.0]],
  });
}
