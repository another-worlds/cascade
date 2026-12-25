// The jack of the roadside and the tool box it lies in
// (docs/tasks/2026-12-24-cooler-and-kit-parts.md, 4). The places, the sizes and
// the axes are the list's. The hand moves the jack by its lever, so the lever's
// end is orange; the valve that lets the oil go is red; the box opens by itself
// and wears the paint of the vehicle it hangs on.
import {Kit, PI, slab, plateOf, pull, circle, lathe, cyl} from '../nodes/common.mjs';
import {L, bar, corner, pipe, words} from './paint.mjs';

/** An outline in z and y, `w` thick round x. */
const side = (k, pts, x, w, paint, b = 0.002) => k.add(pull(pts, w, b), paint, {r: [0, -PI / 2, 0], p: [x, 0, 0]});

/** The sole, the cylinder, the pump, the seat of the valve; zero in the middle of the underside, +z to the player. */
export function jack_body(k) {
  k.add(pull(plateOf(0.16, 0.22, 0.024), 0.022, 0.003), L.cast, {r: [-PI / 2, 0, 0], p: [0, 0.011, 0]});
  k.add(pull(plateOf(0.136, 0.196, 0.020), 0.003, 0.001), L.frame, {r: [-PI / 2, 0, 0], p: [0, 0.0222, 0]});
  for (const s of [-1, 1]) for (const t of [-1, 1]) k.add(cyl(0.0085, 0.005, 0.001, 6), L.steel, {p: [s * 0.058, 0.0225, t * 0.084]});
  // Cast ribs lead the load from the cylinder into the sole.
  const rib = [[0.050, 0.020], [0.074, 0.020], [0.074, 0.030], [0.060, 0.082], [0.050, 0.092]];
  for (const s of [-1, 1]) for (const z of [-0.026, 0.012]) k.add(pull(s > 0 ? rib : rib.map(([x, y]) => [-x, y]).reverse(), 0.011, 0.002), L.cast, {p: [0, 0, z]});
  side(k, rib.map(([z, y]) => [-z * 1.25 + 0.012, y]).reverse(), 0, 0.012, L.cast);
  k.add(lathe([[0.050, 0.020], [0.062, 0.020], [0.062, 0.048], [0.0565, 0.056], [0.050, 0.056]], 40), L.cast);
  k.add(lathe([[0.050, 0.055], [0.055, 0.057], [0.055, 0.084], [0.0535, 0.0855], [0.0535, 0.0905], [0.055, 0.092], [0.055, 0.258], [0.0535, 0.2595], [0.0535, 0.2645], [0.055, 0.266], [0.055, 0.284], [0.050, 0.286]], 40), L.shell);
  // The collar that is screwed on, with flats for a key; the wiper round the stem.
  k.add(lathe([[0.050, 0.284], [0.058, 0.286], [0.058, 0.300], [0.0555, 0.303]], 40), L.cast);
  k.add(pull(circle(0, 0, 0.0585, 8, PI / 8), 0.022, 0.002), L.cast, {r: [-PI / 2, 0, 0], p: [0, 0.312, 0]});
  k.add(lathe([[0.046, 0.322], [0.046, 0.328], [0.044, 0.330], [0.0365, 0.330], [0.0350, 0.327], [0.0350, 0.300]], 36), L.gum);
  // The pump under the lever: its block, two ears, the plunger that the lever's cam treads on.
  side(k, [[0.045, 0.022], [0.112, 0.022], [0.112, 0.078], [0.104, 0.090], [0.045, 0.090]], 0, 0.052, L.cast, 0.003);
  k.box([-0.021, 0.032, 0.1105], [0.021, 0.072, 0.1130], L.frame, 0.0010);
  const ear = [[0.078, 0.086], [0.112, 0.086], [0.112, 0.130]]; for (let i = 1; i < 8; i++) ear.push([0.095 + 0.017 * Math.cos(i / 8 * PI), 0.130 + 0.017 * Math.sin(i / 8 * PI)]); ear.push([0.078, 0.130]);
  for (const s of [-1, 1]) { side(k, ear, s * 0.0205, 0.009, L.cast, 0.0015); k.x([[0, 0], [0.0095, 0], [0.0095, 0.0045], [0.0078, 0.006], [0, 0.006]], L.steel, s > 0 ? 0.0248 : -0.0308, [0.13, 0.095], 6); }
  k.x([[0, 0], [0.0062, 0], [0.0062, 0.05], [0, 0.05]], L.steel, -0.025, [0.13, 0.095], 16);
  k.add(cyl(0.0125, 0.009, 0.002, 18), L.frame, {p: [0, 0.089, 0.095]}); k.add(cyl(0.0075, 0.018, 0.001, 16), L.steel, {p: [0, 0.095, 0.095]});
  // The valve's block on the left and the pipe of the oil.
  k.box([-0.074, 0.060, 0.020], [-0.030, 0.100, 0.062], L.cast, 0.004); k.z([[0, 0], [0.0100, 0], [0.0100, 0.004], [0.0085, 0.006], [0, 0.006]], L.steel, 0.0610, [-0.07, 0.08], 6);
  k.add(pipe([[0.024, 0.062, 0.070], [0.048, 0.062, 0.070], [0.048, 0.150, 0.0400], [0.034, 0.150, 0.0360]], 0.0042, 0.014), L.copper);
  k.x([[0, 0], [0.0068, 0], [0.0068, 0.007], [0, 0.007]], L.steel, 0.0255, [0.062, 0.070], 6);
  k.add(lathe([[0, 0], [0.0068, 0], [0.0068, 0.006], [0, 0.006]], 6), L.steel, {r: [PI / 2, 0, 0], p: [0.034, 0.150, 0.0405]});
  // Two plates with its name, one for each side of the lever.
  for (const s of [-1, 1]) {
    const a = s * 58 * PI / 180, at = (r, y) => [Math.sin(a) * r, y, Math.cos(a) * r], q = new Kit();
    q.box([-0.0170, -0.068, -0.004], [0.0170, 0.068, 0.0012], L.ink, 0.0012);
    q.mark(words('ДОМКРАТ', 0.116, 0.022, '#1d2226', '#eef2f4', {weight: 800}), 0.116, 0.022, [0, 0, 0.0014], 'z', undefined, PI / 2);
    q.all({r: [0, a, 0], p: at(0.0555, 0.175)}); k.take(q);
  }
}
/** The two stems, one inside the other; zero at the top, they go down 0.25. A mark every 5 cm; the red one says that the oil is out. */
const stem = (r, step, red) => (k) => {
  const p = [[0, -0.25], [r, -0.25]]; for (let y = -0.25 + step; y < -0.02; y += step) p.push([r, y - 0.0012], [r - 0.0007, y - 0.0008], [r - 0.0007, y + 0.0008], [r, y + 0.0012]);
  k.add(lathe([...p, [r, -0.003], [r - 0.003, 0], [0, 0]], 32), L.steel);
  k.add(lathe([[r - 0.001, red], [r + 0.0004, red], [r + 0.0004, red + 0.004], [r - 0.001, red + 0.004]], 32), L.red);
};
export const jack_stem1 = (k) => { stem(0.034, 0.05, -0.1545)(k); k.add(lathe([[0.0245, 0], [0.0325, 0], [0.0325, 0.0012], [0.0305, 0.0022], [0.0245, 0.0022]], 32), L.gum); };
export const jack_stem2 = stem(0.024, 0.05, -0.1870);
/** The head on the inner stem; zero on the top of its rubber. */
export function jack_head(k) {
  k.add(lathe([[0, -0.030], [0.0285, -0.030], [0.0310, -0.028], [0.0400, -0.020], [0, -0.020]], 32), L.steel);
  k.add(pull(plateOf(0.10, 0.10, 0.016), 0.016, 0.0025), L.cast, {r: [-PI / 2, 0, 0], p: [0, -0.014, 0]});
  for (const s of [-1, 1]) for (const t of [-1, 1]) k.box([Math.min(s * 0.002, s * 0.0425), -0.0070, Math.min(t * 0.002, t * 0.0425)], [Math.max(s * 0.002, s * 0.0425), 0, Math.max(t * 0.002, t * 0.0425)], L.gum, 0.0012);
}
/** The lever; zero on its axle, along x; the hand holds it at 0.33, r 0.014. */
export function jack_lever(k) {
  const cam = []; for (let i = 0; i < 20; i++) { const a = i / 20 * 2 * PI; cam.push([0.0165 * Math.cos(a), 0.0165 * Math.sin(a)]); }
  side(k, cam, 0, 0.0290, L.frame, 0.0015);
  k.add(lathe([[0, 0.010], [0.0125, 0.010], [0.0130, 0.012], [0.0130, 0.058], [0.0115, 0.062], [0, 0.062]], 20), L.cast);
  k.add(cyl(0.0095, 0.215, 0.001, 18), L.steel, {p: [0, 0.058, 0]}); k.add(lathe([[0.0090, 0.262], [0.0125, 0.262], [0.0140, 0.265], [0.0140, 0.270], [0.0090, 0.270]], 22), L.orange);
  const g = [[0.0090, 0.270], [0.0140, 0.270]]; for (let i = 0; i < 8; i++) { const y = 0.279 + i * 0.0125; g.push([0.0140, y], [0.0131, y + 0.0010], [0.0131, y + 0.0025], [0.0140, y + 0.0035]); } g.push([0.0140, 0.380], [0.0090, 0.380]);
  k.add(lathe(g, 22), L.gum); k.add(lathe([[0.0090, 0.380], [0.0155, 0.381], [0.0155, 0.391], [0.0125, 0.395], [0, 0.395]], 22), L.orange);
}
/** The wheel of the valve; zero on its axis, along z; half a turn to the left lets the oil go. */
export function jack_knob(k) {
  k.z([[0, -0.020], [0.0065, -0.020], [0.0065, 0.002], [0, 0.002]], L.steel, 0, [0, 0], 16);
  const rim = Array.from({length: 48}, (_, i) => { const a = i / 48 * 2 * PI, r = 0.0225 + 0.0015 * Math.cos(8 * a); return [r * Math.cos(a), r * Math.sin(a)]; });
  slab(k, rim, 0, 0.0150, L.red, 0.0022); k.z([[0, 0], [0.0135, 0], [0.0120, 0.0035], [0, 0.0035]], L.cast, 0.0145, [0, 0], 24);
  k.box([-0.0022, 0.0105, 0.0140], [0.0022, 0.0225, 0.0158], L.white, 0.0006);
}

// ---------------------------------------------------------------- the tool box
/** The walls and the floor, open above and in front; zero in the middle of the box, +x away from the vehicle. */
export const toolbox_shell = (k, paint = L.paint) => {
  bar(k, [-0.120, -0.150, -0.300], [-0.096, 0.147, 0.300], L.frame, 0.004); bar(k, [-0.120, -0.150, -0.300], [0.098, -0.126, 0.300], L.frame, 0.004);
  for (const t of [-1, 1]) {
    bar(k, [-0.120, -0.150, t * 0.300], [0.098, 0.147, t * 0.276], L.frame, 0.004); bar(k, [-0.082, -0.112, t * 0.2985], [0.060, 0.110, t * 0.3030], paint, 0.0014);
    for (let i = 0; i < 4; i++) bar(k, [-0.062 + i * 0.030, -0.080, t * 0.3022], [-0.048 + i * 0.030, 0.078, t * 0.3034], L.cast, 0.0005);
    bar(k, [-0.0945, -0.124, t * 0.2765], [0.092, 0.138, t * 0.2745], L.primer, 0.0005); bar(k, [-0.1205, 0.141, t * 0.297], [0.096, 0.1495, t * 0.279], L.gum, 0.002);
    // The frame that carries it on the vehicle's side.
    bar(k, [-0.145, t * 0.095 - 0.025, -0.340], [-0.097, t * 0.095 + 0.025, 0.340], L.cast, 0.005);
    for (const z of [-1, 1]) k.x([[0, 0], [0.0105, 0], [0.0105, 0.005], [0.0085, 0.007], [0, 0.007]], L.steel, -0.0975, [t * 0.095, z * 0.321], 6);
  }
  bar(k, [-0.0965, -0.124, -0.2755], [-0.0940, 0.138, 0.2755], L.primer, 0.0005); bar(k, [-0.1205, 0.141, -0.297], [-0.099, 0.1495, 0.297], L.gum, 0.002);
  for (let i = 0; i < 3; i++) bar(k, [-0.0945, -0.095, -0.150 + i * 0.150 - 0.030], [-0.0915, 0.075, -0.150 + i * 0.150 + 0.030], L.primer2, 0.001);
  bar(k, [-0.0942, 0.112, -0.20], [-0.0890, 0.126, 0.20], L.cast, 0.0015); bar(k, [-0.0900, 0.1145, -0.19], [-0.0880, 0.1235, 0.19], L.light, 0.0008);
  // The floor: rubber, and two cradles for the cylinder of the jack that lies on its back.
  bar(k, [-0.094, -0.127, -0.274], [0.094, -0.1165, 0.274], L.gum, 0.001);
  const cradle = [[-0.076, -0.118], [0.082, -0.118], [0.082, -0.050], [0.064, -0.034]]; for (let i = 1; i < 12; i++) { const a = -i / 12 * PI; cradle.push([0.0565 * Math.cos(a), -0.005 + 0.0585 * Math.sin(a)]); } cradle.push([-0.064, -0.034], [-0.076, -0.050]);
  for (const z of [0.105, -0.025]) slab(k, cradle.map(([x, y]) => [x, Math.min(y, -0.034)]), z - 0.013, z + 0.013, L.foam, 0.003);
  for (let i = 0; i < 9; i++) k.x([[0, 0], [0.0055, 0], [0.0055, 0.001], [0, 0.001]], L.steel, -0.0945, [i % 2 ? 0.095 : -0.110, -0.24 + i * 0.06], 6);
};
/** The front that falls outward; zero on its hinge, along z, at [0.11, −0.15] of the box. */
export const toolbox_front = (k, paint = L.paint) => {
  const q = new Kit(); // drawn as one looks at it from outside: x to the right, y up, z out
  slab(q, plateOf(0.60, 0.294, 0.022, 0, 0.150), -0.0095, 0.0050, L.frame, 0.003);
  slab(q, plateOf(0.530, 0.224, 0.018, 0, 0.150), 0.0045, 0.0085, paint, 0.0015);
  slab(q, plateOf(0.440, 0.088, 0.010, 0, 0.150), 0.0080, 0.0095, L.ink, 0.0004); q.mark(words('ИНСТРУМЕНТ', 0.400, 0.074, '#1d2226', '#eef2f4', {weight: 800, size: 236}), 0.400, 0.074, [0, 0.150, 0.0099]);
  for (const s of [-1, 1]) { for (const t of [-1, 1]) corner(q, s * 0.300, 0.150 + t * 0.147, s, t, 0.082, 0.0045, 0.0115, 0.026); for (const y of [0.075, 0.225]) q.box([s * 0.243 - 0.010, y - 0.004, 0.0080], [s * 0.243 + 0.010, y + 0.004, 0.0105], L.cast, 0.0012); }
  // Inside, now a shelf: ribs of rubber, and what belongs here.
  slab(q, plateOf(0.548, 0.236, 0.014, 0, 0.150), -0.0125, -0.0090, L.primer, 0.001);
  for (let i = 0; i < 4; i++) q.box([-0.250, 0.170 + i * 0.022, -0.0150], [0.250, 0.180 + i * 0.022, -0.0120], L.gum, 0.0012);
  slab(q, plateOf(0.420, 0.066, 0.006, 0, 0.092), -0.0134, -0.0120, L.ink, 0.0003);
  q.mark(words('ДОМКРАТ · КЛЮЧ', 0.392, 0.054, '#1d2226', '#eef2f4', {weight: 800}), 0.392, 0.054, [0, 0.092, -0.0137], '-z', undefined, PI);
  for (const s of [-1, 0, 1]) q.x([[0, 0], [0.0085, 0], [0.0085, 0.070], [0, 0.070]], L.steel, s * 0.225 - 0.035, [0.0045, 0], 14);
  q.all({r: [0, PI / 2, 0]}); k.take(q);
};
/** The lid; zero on its hinge, along z, at [−0.12, 0.15] of the box; it goes up. A pan with the clips of the key under it. */
export const toolbox_lid = (k, paint = L.paint) => {
  bar(k, [-0.005, 0.0215, -0.305], [0.245, 0.028, 0.305], L.frame, 0.0028);
  for (const t of [-1, 1]) { bar(k, [-0.005, 0.0005, t * 0.305], [0.245, 0.026, t * 0.2985], L.frame, 0.0025); bar(k, [t > 0 ? 0.2385 : -0.005, 0.0005, -0.303], [t > 0 ? 0.245 : 0.0015, 0.026, 0.303], L.frame, 0.0025); }
  bar(k, [0.024, 0.0270, -0.268], [0.214, 0.0305, 0.268], paint, 0.0014); for (const z of [-0.17, 0, 0.17]) bar(k, [0.045, 0.0300, z - 0.055], [0.193, 0.0316, z + 0.055], L.cast, 0.0008);
  for (const z of [-1, 1]) for (const x of [0.012, 0.227]) k.add(cyl(0.0075, 0.0042, 0.0008, 6), L.steel, {p: [x, 0.0272, z * 0.287]});
  bar(k, [0.236, -0.006, -0.080], [0.264, 0.029, 0.080], L.cast, 0.004); bar(k, [0.2630, 0.004, -0.060], [0.2652, 0.019, 0.060], L.frame, 0.001); // the bolt that holds it shut
  bar(k, [0.002, 0.0195, -0.298], [0.238, 0.0218, 0.298], L.primer, 0.0006);
  for (const s of [-1, 1]) { for (const e of [-1, 1]) bar(k, [0.060 + e * 0.0145, 0.0200, s * 0.120 - 0.011], [0.060 + e * 0.0195, -0.0230, s * 0.120 + 0.011], L.cast, 0.0015); k.box([0.0435, 0.0150, s * 0.120 - 0.013], [0.0765, 0.0202, s * 0.120 + 0.013], L.cast, 0.0012); }
  for (const s of [-1, 0, 1]) k.z([[0, 0], [0.0085, 0], [0.0085, 0.070], [0, 0.070]], L.steel, s * 0.225 - 0.035, [0, 0.0060], 14);
};
/** The power key in the lid's clips, 0.42 long, in the lid's own frame; it is gone while the hand has it. */
export function toolbox_key(k) {
  const at = [0.060, -0.016];
  k.z([[0, 0], [0.0122, 0], [0.0140, 0.002], [0.0140, 0.118], [0.0122, 0.120], [0, 0.120]], L.gum, -0.210, at, 20); k.z([[0.0090, 0], [0.0152, 0], [0.0152, 0.010], [0.0090, 0.010]], L.orange, -0.092, at, 20);
  k.z([[0, 0], [0.0100, 0], [0.0100, 0.215], [0, 0.215]], L.steel, -0.082, at, 18); k.z([[0.0090, 0], [0.0145, 0.001], [0.0145, 0.024], [0.0090, 0.025]], L.gun, 0.090, at, 20);
  k.z([[0, 0], [0.0170, 0], [0.0170, 0.030], [0, 0.030]], L.gun, 0.128, at, 24);
  slab(k, circle(at[0], at[1], 0.0290, 6), 0.156, 0.210, L.gun, 0.003); k.z([[0, 0], [0.0190, 0], [0.0190, 0.0006], [0, 0.0006]], L.bore, 0.2098, at, 6);
}
