// What people have on them besides their tools (ADR 0095): clothes folded the
// way they lie on a floor or a shelf, a plate vest, a helmet, gloves. And the
// thing «body»: people.mjs draws the one who lies there, so the thing has no
// picture of its own, only its room and its size under the dot.
import {addThing, Kit, P, bbox, cyl, lathe, tube, extr, nameCell} from '../things.mjs';
import {addHold} from '../hands/rig.mjs';
import {ROOMS} from '../tare/things.mjs';

const PI = Math.PI;
void Kit;

/** The body as it lies: across, over the floor, along. */
export const LIES = [0.66, 0.36, 1.78];
/** Sitting: over a table or on a seat. */
export const SITS = [0.7, 1.2, 0.95];
/** What is in it is laid out on the floor beside it (hands/box.mjs): a strip along the body, so far from its middle. */
ROOMS.body = {w: 1.36, d: 0.46, floor: 0.006, edge: 0.2, turn: 0, lid: 0, back: 0, beside: 0.62};
addThing('body', (k) => { k.add(bbox(0.002, 0.002, 0.002, 0.0005), P.dark, {p: [0, -0.05, 0]}); return {size: LIES}; });

/** A layer of folded cloth: flat, its fold a soft roll along the near edge. */
function layer(k, w, d, h, y, paint, {x = 0, z = 0} = {}) {
  k.add(bbox(w, h, d - h, h * 0.42), paint, {p: [x, y + h / 2, z - h / 2]});
  k.add(cyl(h * 0.52, w - 0.004, h * 0.2, 14), paint, {p: [x - (w - 0.004) / 2, y + h / 2, z + d / 2 - h * 0.95], r: [0, 0, -PI / 2]});
}
/** A collar that stands a little open. */
function collar(k, y, z, paint, r = 0.062) {
  k.add(tube(Array.from({length: 9}, (_, i) => { const a = -0.35 + i / 8 * (PI + 0.7); return [Math.cos(a) * r * 1.25, y + 0.006 + 0.012 * Math.sin(a), z - Math.sin(a) * r]; }), 0.0125, 20, 8), paint);
}

addThing('overalls', (k) => {
  const C = {c: 0x3f5468, r: 0.93}, D = {c: 0x33465a, r: 0.93}, S = {c: 0xd9dcd2, r: 0.35};
  layer(k, 0.35, 0.28, 0.026, 0, D);
  layer(k, 0.342, 0.272, 0.024, 0.0245, C, {x: 0.003});
  layer(k, 0.33, 0.26, 0.022, 0.047, C, {x: -0.004, z: -0.003});
  // The zip down the middle, two bright bands across, a pocket with its flap.
  k.add(bbox(0.012, 0.003, 0.19, 0.001), P.steel, {p: [-0.004, 0.0695, 0.02]});
  for (const z of [0.03, 0.062]) k.add(bbox(0.326, 0.002, 0.016, 0.0008), S, {p: [-0.004, 0.0696, z]});
  k.add(bbox(0.085, 0.006, 0.072, 0.002), D, {p: [0.095, 0.070, -0.035]}); k.add(bbox(0.087, 0.004, 0.022, 0.0015), C, {p: [0.095, 0.074, -0.06]});
  k.label(nameCell('СМЕНА', '', '#e8752a'), 0.062, 0.0155, {p: [-0.095, 0.0712, -0.03], r: [-PI / 2, 0, 0]});
  collar(k, 0.064, -0.082, D);
  return {size: [0.35, 0.082, 0.28]};
});
addThing('jacket', (k, d) => {
  // Whose it was one sees by its cloth: a cook's is white, a raider's rust.
  const n = String(d.name ?? ''), hue = /повар/i.test(n) ? 0xd9d8d0 : /Ржав/i.test(n) ? 0x7a3f28 : 0x5d5546, C = {c: hue, r: 0.9}, D = {c: /повар/i.test(n) ? 0xb9b8b0 : 0x3a362f, r: 0.92};
  layer(k, 0.36, 0.29, 0.034, 0, C);
  layer(k, 0.35, 0.28, 0.034, 0.033, C, {x: -0.003});
  // The sleeves folded in from both sides, buttons, the lining at the neck.
  for (const s of [-1, 1]) k.add(bbox(0.088, 0.02, 0.21, 0.008), C, {p: [s * 0.108, 0.073, 0.018], r: [0, s * 0.10, 0]});
  for (const s of [-1, 1]) k.add(bbox(0.09, 0.022, 0.026, 0.008), D, {p: [s * 0.122, 0.0735, 0.118], r: [0, s * 0.10, 0]});
  k.add(bbox(0.006, 0.004, 0.22, 0.001), D, {p: [0.012, 0.0685, 0.02]});
  for (let i = 0; i < 4; i++) k.add(cyl(0.0062, 0.004, 0.001, 14), P.brass, {p: [-0.006, 0.0675, -0.04 + i * 0.045]});
  collar(k, 0.068, -0.09, D, 0.068);
  return {size: [0.36, 0.086, 0.29]};
});
addThing('vest', (k) => {
  const C = {c: 0x4a5144, r: 0.88}, D = {c: 0x2e332b, r: 0.9}, front = [[-0.115, 0.215], [-0.145, 0.12], [-0.165, 0.05], [-0.165, -0.17], [-0.14, -0.2], [0.14, -0.2], [0.165, -0.17], [0.165, 0.05], [0.145, 0.12], [0.115, 0.215], [0.07, 0.215], [0.05, 0.15], [-0.05, 0.15], [-0.07, 0.215]];
  // The back plate below, the front one on it; the sides laced.
  k.add(extr(front, 0.036, 0.008), D, {p: [0, 0.018, -0.006], r: [-PI / 2, 0, 0]});
  k.add(extr(front, 0.044, 0.012), C, {p: [0, 0.058, 0], r: [-PI / 2, 0, 0]});
  k.add(extr([[-0.115, 0.1], [-0.13, 0.05], [-0.13, -0.05], [0.13, -0.05], [0.13, 0.05], [0.115, 0.1]], 0.014, 0.005), C, {p: [0, 0.083, 0.005], r: [-PI / 2, 0, 0]});
  for (const x of [-0.1, 0, 0.1]) { k.add(bbox(0.084, 0.03, 0.1, 0.009), D, {p: [x, 0.088, 0.13]}); k.add(bbox(0.086, 0.012, 0.036, 0.004), C, {p: [x, 0.102, 0.098]}); }
  for (let i = 0; i < 4; i++) k.add(bbox(0.25, 0.004, 0.009, 0.0015), D, {p: [0, 0.0905, 0.045 - i * 0.026]});
  for (const s of [-1, 1]) { k.add(bbox(0.046, 0.022, 0.09, 0.008), D, {p: [s * 0.093, 0.078, -0.185]}); k.add(bbox(0.03, 0.05, 0.16, 0.01), D, {p: [s * 0.162, 0.034, 0.06]}); k.add(bbox(0.03, 0.01, 0.018, 0.003), P.steel, {p: [s * 0.093, 0.091, -0.165]}); }
  return {size: [0.35, 0.108, 0.44]};
});
addThing('helmet', (k) => {
  const C = {c: 0xd5d8d1, r: 0.42}, S = [0.94, 1, 1.12];
  k.add(lathe([[0.118, 0.014], [0.128, 0.004], [0.136, 0.006], [0.136, 0.05], [0.127, 0.098], [0.102, 0.138], [0.062, 0.162], [0, 0.17]], 30), C, {s: S});
  k.add(lathe([[0, 0.158], [0.058, 0.151], [0.095, 0.128], [0.118, 0.092], [0.124, 0.05], [0.118, 0.014]].map(([r, y]) => [r, y]), 26), P.dark, {s: S});
  // A ridge over the top, the brim, rails and lamps at the temples, the strap.
  k.add(tube([[0, 0.055, 0.151], [0, 0.118, 0.126], [0, 0.162, 0.062], [0, 0.172, -0.01], [0, 0.156, -0.078], [0, 0.104, -0.134]], 0.0085, 22, 8), {c: 0xb9bdb6, r: 0.45});
  k.add(extr(Array.from({length: 13}, (_, i) => { const a = 0.35 + i / 12 * (PI - 0.7); return [Math.cos(a) * 0.137, Math.sin(a) * 0.158]; }).concat(Array.from({length: 13}, (_, i) => { const a = PI - 0.35 - i / 12 * (PI - 0.7); return [Math.cos(a) * 0.128, Math.sin(a) * 0.196 - 0.006]; })), 0.008, 0.002), C, {p: [0, 0.022, 0], r: [PI / 2, 0, 0]});
  for (const s of [-1, 1]) { k.add(bbox(0.012, 0.022, 0.13, 0.004), P.graph, {p: [s * 0.131, 0.06, -0.004]}); k.add(bbox(0.02, 0.028, 0.036, 0.005), P.graph, {p: [s * 0.136, 0.062, 0.05]}); }
  k.add(cyl(0.0095, 0.004, 0.001, 14), {c: 0xfff1d8, r: 0.3, g: 0.5}, {p: [0.137, 0.062, 0.068], r: [PI / 2, 0, 0]});
  for (const z of [0.045, -0.045]) k.add(bbox(0.2, 0.0035, 0.016, 0.0012), P.strap, {p: [0, 0.006, z]});
  k.add(bbox(0.028, 0.008, 0.022, 0.002), P.dark, {p: [0.03, 0.008, 0.045]});
  k.add(bbox(0.15, 0.012, 0.002, 0.0008), P.orange, {p: [0, 0.047, -0.1535]});
  return {size: [0.275, 0.178, 0.34]};
});
/** A flat glove from above, its fingers to +y. */
const GLOVE = [[-0.034, -0.095], [0.034, -0.095], [0.038, -0.035], [0.052, 0.0], [0.074, 0.03], [0.066, 0.045], [0.044, 0.03], [0.040, 0.055], [0.038, 0.105], [0.022, 0.108], [0.019, 0.062], [0.016, 0.062], [0.013, 0.118], [-0.003, 0.118], [-0.005, 0.062], [-0.008, 0.062], [-0.012, 0.110], [-0.026, 0.107], [-0.026, 0.058], [-0.029, 0.057], [-0.036, 0.088], [-0.049, 0.084], [-0.044, 0.02], [-0.040, -0.035]];
addThing('gloves', (k) => {
  const C = {c: 0x8a6a3c, r: 0.88}, D = {c: 0x2c3036, r: 0.85};
  const one = (side, p, r) => {
    const pts = side > 0 ? GLOVE : GLOVE.map(([x, y]) => [-x, y]).reverse();
    k.add(extr(pts, 0.019, 0.006), C, {p, r: [-PI / 2, 0, r]});
    const c = Math.cos(r), s = Math.sin(r), at = (x, z) => [p[0] + x * c + z * s, p[1], p[2] - x * s + z * c];
    const [x, , z] = at(0, 0.068), [u, , v] = at(0, -0.012);
    k.add(bbox(0.073, 0.022, 0.05, 0.006), D, {p: [x, p[1], z], r: [0, r, 0]});
    k.add(bbox(0.05, 0.006, 0.045, 0.002), D, {p: [u, p[1] + 0.0105, v], r: [0, r, 0]});
  };
  one(1, [0.012, 0.0095, 0.004], 0.16); one(-1, [-0.016, 0.029, 0.0], -0.24);
  return {size: [0.17, 0.042, 0.23]};
});

addHold('overalls', {type: 'palm', p: [0, 0, 0.03], yaw: 0.4}); addHold('jacket', {type: 'palm', p: [0, 0, 0.03], yaw: 0.4});
addHold('vest', {type: 'grip', R: 0.012, p: [0, 0.078, -0.185], r: [PI / 2, 0, 0]});
addHold('helmet', {type: 'palm', p: [0, 0, 0], yaw: 0.5});
addHold('gloves', {type: 'palm', p: [0, 0, 0], yaw: 0.3});
