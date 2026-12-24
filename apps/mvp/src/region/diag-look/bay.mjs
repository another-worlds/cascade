// The compartment of spares in the rover's bed
// (docs/tasks/2026-12-24-cooler-and-kit-parts.md, 6): a flat box on skids whose
// drawer goes out over the lid of the motor, eighteen parts in nests of their
// own shape. The places and the sizes are the list's. Zero of every node but
// the latch is the middle of the box's underside, +z back to the player.
import {PI, slab, plateOf, pull, circle, handle, cyl} from '../nodes/common.mjs';
import {L, bar, corner, words} from './paint.mjs';

const mz = (half) => [...half, ...half.map(([x, z]) => [x, -z]).reverse()], mx = (half) => [...half, ...half.map(([x, z]) => [-x, z]).reverse()];
const H = PI / 2, SIDE = [0, H, 0], UP = [-H, 0, 0], ACROSS = [-H, 0, -H], EDGE = [H, H, 0];
/** The middle of the drawer along z, the floor that the parts stand on, the top of the foam. */
export const TRAY_Z = 0.02, FLOOR = 0.097;
const FOAM = 0.109;
/**
 * The nests: the unit's kind and its part, the middle in the drawer (x, z), how
 * the part is turned (Euler, XYZ), and the shadow of the part from above, mm
 * from the middle of its box, 2.5 mm wider than the part itself.
 */
export const NESTS = [
  ['cooler', 'filter', -0.248, -0.097, SIDE, mz([[-29, -39], [-32, -42], [-32, -58], [-29, -61], [14, -61], [17, -57], [17, -47], [14, -42], [14, -30], [25, -29], [31, -22]])],
  ['cooler', 'sensor', -0.248, 0.036, ACROSS, [[-26, -38], [-1, -38], [6, -32], [6, 5], [19, 12], [26, 19], [32, 32], [29, 37], [25, 38], [21, 36], [15, 24], [6, 18], [0, 25], [-25, 25], [-32, 19], [-32, -32]]],
  ['cooler', 'fuse', -0.248, 0.133, UP, circle(0, 0, 25, 24)],
  ['computer', 'fuse', -0.161, -0.135, EDGE, mz([[-17, -14], [-12, -18], [-4, -18], [-1, -15], [12, -15], [17, -11]])],
  ['computer', 'contact', -0.161, -0.046, UP, [[-7, -28], [-1, -30], [6, -28], [9, -23], [9, -4], [21, -4], [26, 1], [26, 26], [21, 30], [-21, 30], [-26, 26], [-26, 1], [-21, -4], [-9, -4], [-9, -23]]],
  ['computer', 'board', -0.161, 0.088, EDGE, mz([[-41, -60], [-37, -63], [16, -63], [23, -57], [23, -16], [36, -16], [41, -11]])],
  ['steer', 'spool', -0.065, -0.110, SIDE, mz([[-34, -15], [-26, -18], [-26, -25], [-34, -28], [-34, -51], [-28, -54], [-28, -64], [-26, -66], [0, -66], [3, -64], [3, -54], [8, -51], [8, -28], [1, -26], [1, -24], [22, -24], [28, -18], [34, -5]])],
  ['steer', 'hose', -0.065, 0.046, ACROSS, [...mz([[-39, -49], [-39, -71], [-37, -73], [-17, -73], [8, -67], [16, -62], [29, -43], [37, -21], [39, -5]]), [-37, 47], [0, 47], [16, 22], [16, -22], [0, -47], [-37, -47]]],
  ['steer', 'fuse', -0.065, 0.155, [0, 0, 0], mx([[-4, 20], [-8, 16], [-8, 4], [-22, 3], [-27, -3], [-27, -15], [-22, -20]])],
  ['wheel', 'fuse', 0.030, -0.114, SIDE, mz([[-21, -20], [-24, -23], [-24, -42], [-22, -44], [2, -44], [4, -42], [4, -22], [1, -18], [12, -18], [19, -14], [24, -3]])],
  ['wheel', 'contact', 0.030, 0.004, UP, mx([[-19, -39], [-27, -34], [-25, -4], [-32, 4], [-32, 28], [-23, 39]])],
  ['wheel', 'bearing', 0.030, 0.117, UP, circle(0, 0, 40.5, 30)],
  ['motor', 'fuse', 0.122, -0.111, SIDE, mz([[-22, -22], [-25, -27], [-25, -42], [-22, -46], [5, -46], [7, -42], [7, -27], [5, -22], [5, -12], [21, -12], [25, -8]])],
  ['motor', 'contact', 0.122, 0.005, UP, [[22, -34], [29, -31], [33, -25], [31, -17], [18, -10], [7, 2], [16, 3], [22, 9], [22, 28], [15, 34], [-27, 34], [-33, 27], [-33, 8], [-26, 2], [-14, 2], [-10, -10], [2, -23], [14, -32]]],
  ['motor', 'key', 0.122, 0.116, SIDE, mz([[-37, -37], [-34, -40], [-28, -40], [-24, -37], [-9, -37], [-6, -33], [13, -33], [15, -30], [15, -26], [13, -23], [23, -23], [30, -19], [37, -2]])],
  ['battery', 'fuse', 0.228, -0.145, [PI, 0, -H], mz([[-30, -9], [-37, -12], [-37, -28], [-33, -31], [-15, -31], [-13, -28], [-13, -17], [5, -16], [10, -12], [11, -6], [31, -6], [37, -2]])],
  ['battery', 'contact', 0.228, -0.058, EDGE, [[18, -41], [31, -41], [33, -29], [44, -28], [50, -22], [53, -10], [53, -6], [50, -3], [50, 4], [44, 10], [25, 11], [19, 29], [10, 37], [-8, 41], [-23, 39], [-53, 17], [-53, 15], [-42, 0], [-37, -2], [-13, 17], [-2, 15], [-2, 3], [-5, -6], [-5, -11], [-2, -15], [-2, -22], [4, -28], [15, -29], [15, -39]]],
  ['battery', 'cell', 0.228, 0.088, [-H, 0, PI], mx([[-8, 88], [-18, 80], [-23, 67], [-22, 57], [-16, 47], [-34, 47], [-38, 39], [-38, -84], [-33, -89]])],
];
/** The plates over the columns, on the drawer's far wall, where no part hides them: the middle and how wide; the print looks at the player, on z = `PLATE.z`. */
export const PLATES = [[-0.2510, 0.090], [-0.1590, 0.084], [-0.0655, 0.090], [0.0295, 0.086], [0.1245, 0.092], [0.2350, 0.114]], PLATE = {y: 0.160, z: -0.1726, h: 0.024};
const NAMES = ['ОХЛАЖДЕНИЕ', 'КОМПЬЮТЕР', 'РУЛЬ', 'КОЛЕСО', 'МОТОР', 'БАТАРЕЯ'];

/** The box: a frame on two skids, walls, a flat lid; open to the player. */
export function bay_shell(k, paint = L.paint) {
  for (const s of [-1, 1]) {
    // A skid: a plate with holes on a flat runner.
    const holes = [-0.140, 0, 0.115].map((z) => plateOf(0.090, 0.026, 0.009, z, 0.031));
    k.add(pull([[-0.226, 0.004], [-0.212, 0], [0.212, 0], [0.226, 0.004], [0.226, 0.064], [-0.226, 0.064]], 0.010, 0.0015, holes), L.frame, {r: [0, -H, 0], p: [s * 0.350, 0, 0]});
    bar(k, [s * 0.300, 0, -0.222], [s * 0.354, 0.007, 0.222], L.cast, 0.002);
    // The wall, two pressed panels in the paint of the vehicle, a carrying bar sunk between them.
    bar(k, [s * 0.3585, 0.058, -0.228], [s * 0.3530, 0.1960, 0.228], L.frame, 0.002);
    for (const t of [-1, 1]) bar(k, [s * 0.3575, 0.076, t * 0.060], [s * 0.3603, 0.182, t * 0.188], paint, 0.0012);
    bar(k, [s * 0.3575, 0.098, -0.050], [s * 0.3592, 0.160, 0.050], L.pit, 0.0008); bar(k, [s * 0.3580, 0.122, -0.053], [s * 0.3612, 0.137, 0.053], L.gum, 0.0014);
    // Cast posts at the corners, the channel of the slide.
    for (const t of [-1, 1]) { bar(k, [s * 0.3340, 0.002, t * 0.2060], [s * 0.3608, 0.1985, t * 0.2305], L.cast, 0.0035); for (const y of [0.030, 0.090, 0.165]) k.x([[0, 0], [0.0070, 0], [0.0070, 0.0012], [0, 0.0012]], L.steel, s > 0 ? 0.3604 : -0.3616, [y, t * 0.2185], 6); }
    bar(k, [s * 0.3455, 0.100, -0.215], [s * 0.3540, 0.150, 0.205], L.gun, 0.0012);
  }
  // The floor under the drawer, the wall to the cab, the lid with strips of rubber: things are laid on it.
  bar(k, [-0.354, 0.058, -0.228], [0.354, 0.0700, 0.226], L.frame, 0.002); bar(k, [-0.330, 0.0695, -0.218], [0.330, 0.0706, 0.200], L.primer2, 0.0003);
  bar(k, [-0.356, 0.004, -0.2285], [0.356, 0.197, -0.2220], L.frame, 0.002); bar(k, [-0.332, 0.074, -0.2225], [0.332, 0.182, -0.2212], L.primer, 0.0004); bar(k, [-0.290, 0.070, -0.2280], [0.290, 0.176, -0.2302], paint, 0.0010);
  bar(k, [-0.358, 0.1860, -0.2290], [0.358, 0.1970, 0.2290], L.frame, 0.002);
  bar(k, [-0.320, 0.1960, -0.196], [0.320, 0.1984, 0.196], paint, 0.0010); for (let i = 0; i < 7; i++) bar(k, [-0.285 + i * 0.095 - 0.011, 0.1978, -0.170], [-0.285 + i * 0.095 + 0.011, 0.2000, 0.170], L.gum, 0.0010);
  bar(k, [-0.332, 0.1835, 0.2160], [0.332, 0.1870, 0.2300], L.cast, 0.0012); bar(k, [-0.290, 0.1838, 0.2050], [0.290, 0.1864, 0.2130], L.light, 0.0008); // the lamp over the drawer
  bar(k, [-0.300, 0.012, 0.2200], [0.300, 0.054, 0.2265], L.frame, 0.002); for (let i = 0; i < 11; i++) bar(k, [-0.270 + i * 0.054 - 0.018, 0.022, 0.2255], [-0.270 + i * 0.054 + 0.018, 0.044, 0.2275], L.cast, 0.0008);
}
/** The beam across the bed; its ends sit in the two rear locks of the bed. */
export function bay_foot(k) {
  k.box([-0.606, 0.004, 0.182], [0.606, 0.046, 0.218], L.cast, 0.005);
  for (const s of [-1, 1]) {
    bar(k, [s * 0.580, 0, 0.180], [s * 0.620, 0.050, 0.220], L.gun, 0.004); bar(k, [s * 0.400, 0.0450, 0.188], [s * 0.560, 0.0474, 0.212], L.gum, 0.0010);
    k.add(cyl(0.0105, 0.0055, 0.0012, 6), L.steel, {p: [s * 0.600, 0.0465, 0.200]});
    k.z([[0, 0], [0.0095, 0], [0.0095, 0.0024], [0, 0.0024]], L.steel, 0.2190, [s * 0.600, 0.025], 6);
  }
}
/** The middle piece of the slides: it goes half as far as the drawer. */
export function bay_rail(k) {
  for (const s of [-1, 1]) { bar(k, [s * 0.3318, 0.106, -0.212], [s * 0.3450, 0.144, 0.212], L.steel, 0.0014); for (const y of [0.114, 0.136]) bar(k, [s * 0.3312, y - 0.0022, -0.208], [s * 0.3324, y + 0.0022, 0.208], L.gun, 0.0003); }
}
/** The drawer, shut; it goes 0.40 back. The parts stand on `FLOOR`, each in `NESTS`. */
export function bay_drawer(k, paint = L.paint) {
  const Z0 = -0.19, Z1 = 0.23, lie = (pts, y0, y1, col, b, holes = []) => k.add(pull(pts, y1 - y0, b, holes), col, {r: [-H, 0, 0], p: [0, (y0 + y1) / 2, TRAY_Z]});
  k.box([-0.329, 0.072, Z0 + 0.001], [0.329, 0.092, Z1 - 0.004], L.frame, 0.003); k.box([-0.299, 0.090, Z0 + 0.014], [0.299, FLOOR, Z1 - 0.014], L.pit, 0.0005);
  for (const s of [-1, 1]) { bar(k, [s * 0.299, 0.074, Z0], [s * 0.329, 0.1800, Z1 - 0.004], L.frame, 0.003); bar(k, [s * 0.303, 0.1790, Z0 + 0.010], [s * 0.325, 0.1820, Z1 - 0.018], L.gum, 0.0012); bar(k, [s * 0.3270, 0.104, Z0 + 0.004], [s * 0.3308, 0.146, Z1 - 0.016], L.steel, 0.0010); bar(k, [s * 0.2990, FOAM, Z0 + 0.016], [s * 0.2975, 0.176, Z1 - 0.016], L.primer, 0.0004); }
  k.box([-0.329, 0.074, Z0], [0.329, 0.1800, Z0 + 0.015], L.frame, 0.003); k.box([-0.296, FOAM, Z0 + 0.0145], [0.296, 0.176, Z0 + 0.0160], L.primer, 0.0004); k.box([-0.296, FOAM, Z1 - 0.0164], [0.296, 0.176, Z1 - 0.0148], L.primer, 0.0004);
  // The nests, each cut by the shape of its own part: an empty one says what is missing.
  lie(plateOf(0.5975, 0.3895, 0.004), FLOOR - 0.0005, FOAM, L.shell2, 0.0012, NESTS.map(([, , x, z, , o]) => o.map(([a, b]) => [x + a / 1000, -(z + b / 1000)])));
  for (const [x, w] of PLATES) k.box([x - w / 2, PLATE.y - PLATE.h / 2, PLATE.z - 0.0022], [x + w / 2, PLATE.y + PLATE.h / 2, PLATE.z - 0.0002], L.ink, 0.0006);
  // The face: a cup for the fingers behind the bar, the name on the left.
  slab(k, plateOf(0.660, 0.110, 0.012, 0, 0.127), Z1 - 0.0150, Z1 - 0.0010, L.frame, 0.003, [plateOf(0.276, 0.066, 0.012, 0, 0.127)]); k.box([-0.144, 0.090, Z1 - 0.0165], [0.144, 0.164, Z1 - 0.0145], L.pit, 0.0005);
  for (const s of [-1, 1]) { slab(k, plateOf(0.164, 0.080, 0.010, s * 0.234, 0.127), Z1 - 0.0015, Z1 + 0.0012, paint, 0.0010); for (const t of [-1, 1]) corner(k, s * 0.330, 0.127 + t * 0.055, s, t, 0.040, Z1 - 0.0025, Z1 + 0.0024, 0.013); }
  slab(k, plateOf(0.144, 0.036, 0.006, -0.234, 0.127), Z1 + 0.0010, Z1 + 0.0020, L.ink, 0.0003); k.mark(words('ЗАПАСНЫЕ', 0.132, 0.028, '#1d2226', '#eef2f4', {weight: 800}), 0.132, 0.028, [-0.234, 0.127, Z1 + 0.0023]);
  for (let i = 0; i < 4; i++) k.box([0.172, 0.1040 + i * 0.0135, Z1 + 0.0008], [0.296, 0.1095 + i * 0.0135, Z1 + 0.0022], L.cast, 0.0006);
  handle(k, [-0.12, 0.127, Z1 - 0.0010], [0.12, 0.127, Z1 - 0.0010], 0.021, 0.0095, L.orange, L.cast);
}
/** The latch in the cup under the bar, a leaf for the fingers; zero on its axis, along x, at [0, 0.104, 0.219]; it lifts by −14° round x while the hand holds the bar. */
export function bay_latch(k) {
  k.box([-0.070, -0.0025, 0], [0.070, 0.0025, 0.0300], L.steel, 0.0016); for (let i = 0; i < 3; i++) k.box([-0.060, 0.0020, 0.012 + i * 0.006], [0.060, 0.0032, 0.0145 + i * 0.006], L.cast, 0.0005);
  k.x([[0, 0], [0.0042, 0], [0.0042, 0.156], [0, 0.156]], L.gun, -0.078, [0, 0], 12);
}
/** The names over the columns, for the drawer's own frame, if the code does not draw its own. */
export function bay_names(k, names = NAMES) {
  names.forEach((t, i) => { const [x, w] = PLATES[i]; k.mark(words(t, w - 0.005, 0.020, '#1d2226', '#eef2f4', {weight: 800}), w - 0.005, 0.020, [x, PLATE.y, PLATE.z]); });
}
