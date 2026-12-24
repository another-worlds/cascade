// How the diagnostic case and its box on the vehicle look (diag/kit.mjs and
// diag/box.mjs are how they move). Each function draws one node of
// docs/tasks/2026-12-24-cooler-and-kit-parts.md into a Kit, in the node's own
// frame: the places, the sizes and the handles are the list's. Drawn after the
// hand tool carrier of Apollo (a table on thin legs, the tools round it) and
// the hard cases of a field crew; the box is a tool crib of an air base: the
// shape of what belongs there is painted on its wall, so an empty one is seen.
import {THREE, PI, slab, plateOf, heads, handle, lathe, cyl, ring, tube, pull} from '../nodes/common.mjs';
import {L, bar, corner, words} from './paint.mjs';

const W = 0.46, D = 0.33, DECK = 0.0705, LID = 0.04, HW = W / 2, HD = D / 2;
const NEST = [-0.14, 0, 0.14], NEST_Z = -0.086, WAND = [[-0.186, 'yellow'], [-0.146, 'sky']], ROLL = [-0.062, 0.084], CORD = [[0.07, 'yellow'], [0.16, 'sky']], CORD_Z = 0.08, FOOT = [[-0.17, 0.10], [0.17, 0.10], [0, -0.13]];
/** Rubber over the four corners, from y0 to y1. */
const bumpers = (k, y0, y1, z0, z1) => { for (const s of [-1, 1]) for (const [a, b] of [[z0, z0 + 0.046], [z1, z1 - 0.046]]) bar(k, [s * (HW - 0.044), y0, a], [s * (HW + 0.0028), y1, b], L.gum, 0.009); };

/** The body with its deck; zero in the middle of its underside. */
export function kit_lower(k) {
  k.box([-HW, 0.004, -HD], [HW, DECK - 0.002, HD], L.shell, 0.012); bumpers(k, 0.0005, DECK - 0.001, -HD - 0.0028, HD + 0.0028);
  bar(k, [-0.0645, 0.006, -HD - 0.0014], [0.0645, DECK - 0.004, HD + 0.0014], L.petrol, 0.002);
  handle(k, [-0.06, 0.04, HD], [0.06, 0.04, HD], 0.032, 0.009, L.orange, L.cast);
  for (const s of [-1, 1]) {
    bar(k, [s * 0.14, 0.03, HD - 0.002], [s * 0.18, DECK - 0.004, HD + 0.006], L.steel, 0.002);
    for (const z of [-1, 1]) bar(k, [s * 0.078, 0.014, z * (HD - 0.002)], [s * 0.130, 0.052, z * (HD + 0.0018)], L.shell2, 0.002);
    // The ends: a ribbed grip.
    bar(k, [s * (HW - 0.002), 0.014, -0.085], [s * (HW + 0.0012), 0.058, 0.085], L.shell2, 0.002); for (let i = 0; i < 8; i++) bar(k, [s * HW, 0.019, -0.076 + i * 0.0206], [s * (HW + 0.0026), 0.053, -0.066 + i * 0.0206], L.cast, 0.001);
  }
  k.mark(words('ДИАГНОСТИКА', 0.112, 0.0155, '#24505f', '#eef5f7', {weight: 800}), 0.112, 0.0155, [0, 0.0162, HD + 0.0018]);
  for (const [x, z] of FOOT) k.add(ring(0.0125, 0.021, 0.006, 0.001, 26), L.cast, {p: [x, 0, z]});
  // The deck: foam in a steel rim.
  const y = DECK, on = (x0, z0, x1, z1, h, paint, b = 0.0008, from = y - 0.003) => k.box([x0, from, z0], [x1, y + h, z1], paint, b);
  on(-HW + 0.012, -HD + 0.012, HW - 0.012, HD - 0.012, -0.0012, L.gun, 0.001, y - 0.007); on(-HW + 0.016, -HD + 0.016, HW - 0.016, HD - 0.016, 0, L.foam, 0.0005);
  for (const x of NEST) { // where the spares lie on their backs, half sunk
    for (const s of [-1, 1]) { on(...(s < 0 ? [x - 0.062, NEST_Z - 0.05, x - 0.055, NEST_Z + 0.05] : [x + 0.055, NEST_Z - 0.05, x + 0.062, NEST_Z + 0.05]), 0.004, L.shell2); on(x - 0.056, NEST_Z + (s < 0 ? -0.05 : 0.043), x + 0.056, NEST_Z + (s < 0 ? -0.043 : 0.05), 0.004, L.shell2); }
    on(x - 0.055, NEST_Z - 0.043, x + 0.055, NEST_Z + 0.043, 0.0008, L.gum, 0.0003);
  }
  k.mark(words('ЗАПАСНЫЕ', 0.082, 0.0165, '#23292e', '#dfe7ec'), 0.082, 0.0165, [0.14, y + 0.0008, NEST_Z + 0.062], 'y');
  for (const [x, c] of WAND) { on(x - 0.015, 0.030, x + 0.015, 0.130, 0.0045, L.gum, 0.0015); on(x - 0.015, 0.132, x + 0.015, 0.143, 0.004, L[c], 0.001); on(x - 0.0065, 0.012, x + 0.0065, 0.028, 0.003, L.shell2, 0.001); }
  k.add(ring(0.0445, 0.050, 0.005, 0.001, 36), L.shell2, {p: [ROLL[0], y - 0.002, ROLL[1]]}); k.add(cyl(0.0155, 0.022, 0.003, 24), L.cast, {p: [ROLL[0], y - 0.001, ROLL[1]]}); // a post for the tape
  k.mark(words('СКРУТКА', 0.062, 0.0145, '#23292e', '#ffd08a'), 0.062, 0.0145, [ROLL[0], y + 0.0008, ROLL[1] + 0.0588], 'y');
  // The right half: the glands of the two cords, the lamps of the battery, a field keyboard.
  on(0.012, -0.010, 0.212, 0.064, 0.0025, L.frame, 0.002); for (let i = 0; i < 8; i++) on(0.022 + i * 0.0085, 0.002, 0.026 + i * 0.0085, 0.052, 0.0032, L.bore, 0.0003);
  for (let i = 0; i < 5; i++) on(0.112 + i * 0.018, 0.004, 0.124 + i * 0.018, 0.0085, 0.0036, i < 4 ? L.on : L.off, 0.0004);
  k.add(ring(0.0135, 0.020, 0.004, 0.0012, 30), L.cast, {p: [0.162, y + 0.0015, 0.036]}); k.add(new THREE.SphereGeometry(0.0138, 20, 14), L.gum, {p: [0.162, y + 0.0002, 0.036]});
  for (const [x, c] of CORD) { k.add(lathe([[0, 0], [0.0115, 0], [0.0115, 0.004], [0.0085, 0.006], [0.0058, 0.0135], [0, 0.0135]], 22), L.gum, {p: [x, y - 0.001, CORD_Z]}); k.add(ring(0.0118, 0.0142, 0.0035, 0.0006, 26), L[c], {p: [x, y - 0.0005, CORD_Z]}); }
  on(0.012, 0.0965, 0.212, 0.1475, 0.0025, L.frame, 0.002);
  for (let r = 0; r < 3; r++) for (let i = 0; i < 11; i++) on(0.0165 + i * 0.01765, 0.1000 + r * 0.0155, 0.0315 + i * 0.01765, 0.1130 + r * 0.0155, 0.0062, r === 2 && i > 3 && i < 7 ? L.key2 : L.key, 0.0014, y + 0.001);
}

/** The lid, the screen in it is the code's; zero on its hinge, it lies along +z. */
export function kit_lid(k) {
  k.box([-HW, 0, -0.002], [HW, LID, D - 0.002], L.shell, 0.010); bumpers(k, 0.001, LID + 0.0015, -0.0045, D + 0.0008);
  bar(k, [-0.0645, 0.003, -0.0034], [0.0645, LID + 0.0012, D - 0.0006], L.petrol, 0.002); bar(k, [-0.098, LID - 0.002, 0.138], [0.098, LID + 0.0022, 0.192], L.petrol, 0.002);
  for (const s of [-1, 1]) for (const x of [0.118, 0.150, 0.182]) bar(k, [s * x, LID - 0.003, 0.058], [s * (x + 0.018), LID + 0.0022, 0.270], L.shell2, 0.002);
  k.mark(words('КЕЙС ДИАГНОСТА', 0.17, 0.0266, '#24505f', '#ffffff', {weight: 800}), 0.17, 0.0266, [0, LID + 0.0026, 0.165], 'y', undefined, PI); // read with the handle up, as it is carried and stands in its box
  for (const s of [-1, 1]) { bar(k, [s * 0.142, -0.012, D - 0.004], [s * 0.178, 0.026, D + 0.008], L.orange, 0.003); bar(k, [s * 0.150, 0.004, D + 0.007], [s * 0.170, 0.018, D + 0.0092], L.cast, 0.001); k.x([[0, 0], [0.007, 0], [0.007, 0.07], [0, 0.07]], L.steel, s * 0.13 - 0.035, [0, 0], 14); }
  // Inside: a flat dark bed for the screen, a rim round it, a small lamp and an eye under it.
  k.box([-HW + 0.012, -0.002, 0.012], [HW - 0.012, 0.004, D - 0.014], L.bore, 0.001);
  for (const s of [-1, 1]) bar(k, [s * 0.2036, -0.0052, 0.016], [s * 0.2170, 0.002, 0.314], L.cast, 0.0015);
  k.box([-0.2170, -0.0052, 0.012], [0.2170, 0.002, 0.0300], L.cast, 0.0015); k.box([-0.2170, -0.0052, 0.3020], [0.2170, 0.002, 0.3155], L.cast, 0.0015);
  k.box([-0.196, -0.0060, 0.0190], [-0.184, -0.0040, 0.0225], L.on, 0.0004); k.add(cyl(0.0032, 0.0014, 0.0004, 16), L.bore, {p: [0, -0.0062, 0.3088]});
}

/** One leg, 0 … 1 along +y: the code stretches it to its length, so what must stay round is flattened for the whole 0.49 m. */
export function kit_leg(k) {
  const q = 1 / 0.49;
  k.add(lathe([[0, 0], [0.0145, 0], [0.0145, 0.022 * q], [0.011, 0.026 * q], [0.011, 0.235 * q], [0, 0.235 * q]], 18), L.gun);
  k.add(lathe([[0, 0.222 * q], [0.0148, 0.222 * q], [0.0148, 0.246 * q], [0.0125, 0.250 * q], [0, 0.250 * q]], 18), L.orange);
  k.add(lathe([[0, 0.24 * q], [0.0082, 0.24 * q], [0.0082, 0.472 * q], [0, 0.472 * q]], 16), L.steel);
  k.add(lathe([[0, 0.462 * q], [0.0115, 0.462 * q], [0.0195, 0.478 * q], [0.0195, 0.485 * q], [0.015, 0.490 * q], [0, 0.490 * q]], 20), L.gum);
}

/** The tray for what was taken out: three beds; two rails go on under the deck, so it hangs on something. */
export function kit_tray(k) {
  for (const z of [-0.095, 0.095]) k.box([-0.225, -0.0075, z - 0.006], [-0.080, -0.0015, z + 0.006], L.steel, 0.0015);
  k.box([-0.085, -0.008, -0.13], [0.085, 0, 0.13], L.shell2, 0.003); k.box([-0.078, -0.0005, -0.123], [0.078, 0.0012, 0.123], L.gum, 0.0004);
  for (const s of [-1, 1]) { bar(k, [s * 0.082, -0.008, -0.13], [s * 0.085, 0.012, 0.13], L.gun, 0.0012); bar(k, [-0.085, -0.008, s * 0.127], [0.085, 0.012, s * 0.13], L.gun, 0.0012); bar(k, [-0.078, 0, s * 0.0425 - 0.0012], [0.078, 0.0055, s * 0.0425 + 0.0012], L.gun, 0.0008); }
  k.mark(words('СНЯТОЕ', 0.05, 0.0115, '#1a1d20', '#dfe7ec'), 0.05, 0.0115, [0, 0.0016, 0.1135], 'y');
}

const probe = (c) => (k) => {
  k.z([[0, 0], [0.0022, 0.004], [0.003, 0.018], [0.0062, 0.02], [0.0062, 0.026], [0.0115, 0.03], [0.0125, 0.036], [0.0098, 0.044], [0.0098, 0.086], [0.0068, 0.094], [0, 0.094]], L[c], 0, [0, 0], 22);
  k.z([[0, -0.012], [0.0024, -0.009], [0.0024, 0.006], [0, 0.006]], L.brass, 0, [0, 0], 12); k.z([[0, 0.088], [0.0066, 0.088], [0.0046, 0.101], [0, 0.101]], L.gum, 0, [0, 0], 16);
  for (let i = 0; i < 5; i++) k.z([[0.0094, 0], [0.0104, 0.0008], [0.0104, 0.0034], [0.0094, 0.0042]], L.gum, 0.048 + i * 0.0072, [0, 0], 20);
};
/** The probes, their points towards −z, zero where the guard ends. */
export const probe_a = probe('yellow'), probe_b = probe('sky');
/** The roll of tape, standing on y = 0. */
export function tape(k) {
  k.add(ring(0.0196, 0.043, 0.026, 0.0025, 40), L.shell2); for (const r of [0.027, 0.032, 0.037]) k.add(ring(r, r + 0.0011, 0.0266, 0.0002, 36), L.gun, {p: [0, -0.0003, 0]});
  k.add(ring(0.0165, 0.0198, 0.028, 0.001, 30), L.orange, {p: [0, -0.001, 0]}); k.box([0.018, 0.003, 0.0398], [0.030, 0.023, 0.0415], L.steel, 0.0006);
}

// ---------- the box on the vehicle: zero in the middle of its underside, +z out of the vehicle ----------

const WALL = 0.012;
/** What a box stands on. On the rover it is the side board of the bed: its top is 0.165 under the box, 0.06 thick, its middle 0.03 behind the box's own. */
const ROVER = {x: 0.2, y: -0.165, z: -0.03, half: 0.0305};
export function box_shell(k, [len, h, d], feet = ROVER) {
  const x = len / 2, z = d / 2, back = -z + WALL;
  if (feet) for (const s of [-1, 1]) { // two posts, each with a clamp over the board and a gusset to the front
    const X = s * feet.x, {y, z: m, half: q} = feet, at = (y0, z0, y1, z1, w, paint, b = 0.002) => k.box([X - w, y0, z0], [X + w, y1, z1], paint, b);
    at(-0.010, -z + 0.006, 0.004, z - 0.012, 0.028, L.cast); at(y + 0.006, m - 0.014, -0.004, m + 0.014, 0.022, L.cast);
    at(y - 0.002, m - q - 0.010, y + 0.014, m + q + 0.010, 0.030, L.cast, 0.003); for (const t of [-1, 1]) at(y - 0.032, t < 0 ? m - q - 0.010 : m + q, y + 0.004, t < 0 ? m - q : m + q + 0.010, 0.030, L.cast);
    k.add(pull([[0, 0], [0, -0.075], [0.012, -0.075], [0.085, -0.012], [0.085, 0]], 0.008, 0.001), L.cast, {p: [X, -0.006, m + 0.012], r: [0, -PI / 2, 0]});
    for (const v of [-0.030, y + 0.024]) k.z([[0, 0], [0.007, 0], [0.007, 0.003], [0.0056, 0.0042], [0, 0.0042]], L.steel, m + 0.0135, [X + 0.013, v], 6);
  }
  k.box([-x, 0, -z], [x, h, back], L.frame, 0.003); k.box([-x, 0, -z], [x, WALL, z], L.frame, 0.003); k.box([-x, h - WALL, -z], [x, h, z - 0.004], L.frame, 0.003);
  for (const s of [-1, 1]) {
    bar(k, [s * x, 0, -z], [s * (x - WALL), h, z], L.frame, 0.003);
    for (let i = 0; i < 5; i++) bar(k, [s * (x - 0.001), 0.10 + i * 0.045, -z + 0.03], [s * (x + 0.0015), 0.122 + i * 0.045, z - 0.035], L.cast, 0.001);
    bar(k, [s * (x - 0.0128), WALL, back], [s * (x - 0.0115), h - WALL, z - 0.008], L.primer, 0.0003);
    // The feet of the case stand on rubber, its corners go between two guides.
    bar(k, [s * 0.138, WALL, back], [s * 0.162, WALL + 0.012, z - 0.03], L.gum, 0.002); bar(k, [s * 0.240, WALL, back], [s * 0.252, 0.075, z - 0.045], L.cast, 0.003);
    for (const y of [0.032, h - 0.032]) k.x([[0, 0], [0.0075, 0], [0.0075, 0.0025], [0, 0.0025]], L.steel, s > 0 ? x - 0.0005 : -x - 0.002, [y, -z + 0.018], 6);
  }
  // Inside: primer, on the back wall the shape of the case with its handle up.
  k.box([-x + WALL, WALL, back - 0.0005], [x - WALL, h - WALL, back + 0.0010], L.primer, 0.0003); k.box([-x + WALL, h - WALL - 0.0012, back], [x - WALL, h - WALL + 0.0005, z - 0.010], L.primer2, 0.0003); k.box([-x + WALL, WALL - 0.0005, back], [x - WALL, WALL + 0.0010, z - 0.004], L.primer2, 0.0003);
  slab(k, plateOf(HW * 2, D, 0.02, 0, 0.026 + HD), back + 0.0006, back + 0.0020, L.petrol, 0.0003); slab(k, plateOf(0.15, 0.036, 0.012, 0, 0.026 + D + 0.015), back + 0.0006, back + 0.0020, L.petrol, 0.0003, [plateOf(0.114, 0.017, 0.006, 0, 0.026 + D + 0.0125)]);
  k.mark(words('КЕЙСА НЕТ', 0.27, 0.056, '#24505f', '#ffd08a', {weight: 800}), 0.27, 0.056, [0, 0.026 + HD, back + 0.0024]);
  for (const s of [-1, 1]) for (const y of [0.075, 0.310]) k.z([[0, 0], [0.018, 0], [0.018, 0.009], [0.014, 0.012], [0, 0.012]], L.gum, back, [s * 0.185, y], 22); // what stops the case
  k.box([-0.2, h - WALL - 0.007, 0.030], [0.2, h - WALL - 0.001, 0.040], L.light, 0.001);
}
/** The door, zero on its hinge at the top, it hangs along −y. */
export function box_door(k, [len, h]) {
  const x = len / 2, y0 = -h + 0.006;
  slab(k, plateOf(len - 0.004, h - 0.006, 0.022, 0, y0 / 2), 0, 0.014, L.frame, 0.004); slab(k, plateOf(len - 0.09, h - 0.172, 0.016, 0, -0.05 - (h - 0.172) / 2), 0.012, 0.018, L.paint, 0.002);
  for (const s of [-1, 1]) for (const t of [-1, 1]) corner(k, s * (x - 0.001), t > 0 ? -0.001 : y0 - 0.001, s, t, 0.058, 0.002, 0.0195, 0.024);
  const mid = -h * 0.42;
  bar(k, [-x + 0.047, mid - 0.036, 0.017], [x - 0.047, mid + 0.036, 0.0188], L.petrol, 0.0006); k.mark(words('ДИАГНОСТИКА', 0.31, 0.048, '#24505f', '#ffffff', {weight: 800}), 0.31, 0.048, [0, mid, 0.0191]);
  handle(k, [-0.05, -h + 0.055, 0.014], [0.05, -h + 0.055, 0.014], 0.028, 0.008, L.orange, L.cast);
  for (const s of [-1, 1]) { k.x([[0, 0], [0.008, 0], [0.008, 0.08], [0, 0.08]], L.steel, s * 0.19 - 0.04, [-0.001, 0.004], 16); bar(k, [s * 0.15, -h + 0.036, 0.013], [s * 0.19, -h + 0.074, 0.020], L.cast, 0.003); bar(k, [s * 0.160, -h + 0.048, 0.0195], [s * 0.180, -h + 0.062, 0.0225], L.steel, 0.001); }
  // Its back is over the head when it is open.
  slab(k, plateOf(len - 0.05, h - 0.055, 0.02, 0, y0 / 2), -0.0015, 0.001, L.primer, 0.0005); for (const s of [-1, 1]) bar(k, [s * 0.12, y0 + 0.05, -0.003], [s * 0.132, -0.05, 0], L.primer2, 0.001);
}
