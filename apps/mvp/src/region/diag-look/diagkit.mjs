// How the diagnostic case looks (diag/kit.mjs is how it moves); its place in the
// cabin is in cabin.mjs. Each function draws one node of
// docs/tasks/2026-12-24-cooler-and-kit-parts.md into a Kit, in the node's own
// frame: the places, the sizes and the handles are the list's. Drawn after the
// hand tool carrier of Apollo (a table on thin legs, the tools round it) and
// the hard cases of a field crew.
import {THREE, PI, plateOf, circle, pull, handle, lathe, cyl, ring} from '../nodes/common.mjs';
import {L, bar, words} from './paint.mjs';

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
    bar(k, [s * 0.078, 0.014, -HD + 0.002], [s * 0.130, 0.052, -HD - 0.0018], L.shell2, 0.002);
    // The ends: a ribbed grip.
    bar(k, [s * (HW - 0.002), 0.014, -0.085], [s * (HW + 0.0012), 0.058, 0.085], L.shell2, 0.002); for (let i = 0; i < 8; i++) bar(k, [s * HW, 0.019, -0.076 + i * 0.0206], [s * (HW + 0.0026), 0.053, -0.066 + i * 0.0206], L.cast, 0.001);
  }
  k.mark(words('ДИАГНОСТИКА', 0.112, 0.0155, '#24505f', '#eef5f7', {weight: 800}), 0.112, 0.0155, [0, 0.0162, HD + 0.0018]);
  k.mark(words('5,2 КГ', 0.042, 0.0135, '#b9c2c8', '#2b3339'), 0.042, 0.0135, [0.102, 0.022, HD + 0.0004]);
  for (const [x, z] of FOOT) k.add(ring(0.0125, 0.021, 0.006, 0.001, 26), L.cast, {p: [x, 0, z]});
  // The deck: foam in a steel rim.
  const y = DECK, on = (x0, z0, x1, z1, h, paint, b = 0.0008, from = y - 0.003) => k.box([x0, from, z0], [x1, y + h, z1], paint, b);
  on(-HW + 0.012, -HD + 0.012, HW - 0.012, HD - 0.012, -0.0012, L.gun, 0.001, y - 0.007); on(-HW + 0.016, -HD + 0.016, HW - 0.016, HD - 0.016, 0, L.foam, 0.0005);
  // The nests of the spares, each cut by the shape of its own part, so an empty one says what is missing.
  const flat = (pts, y0, y1, paint, b, x, holes = []) => k.add(pull(pts, y1 - y0, b, holes), paint, {r: [-PI / 2, 0, 0], p: [x, (y0 + y1) / 2, NEST_Z]});
  const [fuse, filter, sensor] = [circle(0, 0, 0.0262, 28), plateOf(0.1185, 0.052, 0.007), plateOf(0.066, 0.041, 0.006)];
  [fuse, filter, sensor].forEach((hole, i) => {
    on(NEST[i] - 0.058, NEST_Z - 0.046, NEST[i] + 0.058, NEST_Z + 0.046, 0.0006, L.pit, 0.0002);
    flat(plateOf(0.124, 0.100, 0.008), y - 0.002, y + 0.0040, L.shell2, 0.0012, NEST[i], [hole]);
  });
  k.add(cyl(0.0165, 0.0058, 0.0008, 24), L.gum, {p: [NEST[0], y, NEST_Z]}); k.add(ring(0.0085, 0.0125, 0.0060, 0.0004, 22), L.brass, {p: [NEST[0], y, NEST_Z]}); // the fuse stands on its contact
  for (const s of [-1, 1]) { bar(k, [NEST[1] + s * 0.030, y, NEST_Z - 0.021], [NEST[1] + s * 0.024, y + 0.0030, NEST_Z + 0.021], L.gum, 0.0008); bar(k, [NEST[2] + s * 0.027, y, NEST_Z - 0.014], [NEST[2] + s * 0.020, y + 0.0030, NEST_Z + 0.014], L.gum, 0.0008); }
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
