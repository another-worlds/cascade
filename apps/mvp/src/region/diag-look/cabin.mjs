// What stands in the cabin (docs/tasks/2026-12-24-cooler-and-kit-parts.md): the
// dock of the diagnostic case between the seats and the rack of a long weapon
// over the windscreen. The places, the sizes and the axes are the list's. Both
// moving pieces open by themselves while a hand takes the thing, so they are
// not orange: orange is what the hand itself moves.
import {PI, slab, pull, cyl} from '../nodes/common.mjs';
import {L, bar, words} from './paint.mjs';

const HOOK = -0.03;
/** The dock: zero in the middle of its underside, −z ahead. The case stands in it on its edge, the handle up. */
export function dock_shell(k) {
  const X = 0.075, Z = 0.25, T = 0.014;
  k.box([-X, 0, -Z], [X, 0.0112, Z], L.frame, 0.003);
  for (const s of [-1, 1]) {
    bar(k, [s * X, 0, -Z], [s * (X - T), 0.094, Z], L.frame, 0.004); bar(k, [s * (X + 0.0004), 0.088, -Z + 0.012], [s * (X - T - 0.0004), 0.100, Z - 0.012], L.gum, 0.004);
    bar(k, [s * X, 0, s * Z], [-s * X, 0.154, s * (Z - T)], L.frame, 0.004); bar(k, [-X + 0.010, 0.148, s * (Z + 0.0004)], [X - 0.010, 0.160, s * (Z - T - 0.0004)], L.gum, 0.004);
    for (const t of [-1, 1]) { // cast shoes at the corners
      bar(k, [s * (X + 0.0020), 0, t * (Z + 0.0020)], [s * (X - 0.004), 0.082, t * (Z - 0.040)], L.cast, 0.002); bar(k, [s * (X + 0.0020), 0, t * (Z + 0.0020)], [s * 0.040, 0.140, t * (Z - 0.004)], L.cast, 0.002);
      for (const y of [0.018, 0.062]) k.x([[0, 0], [0.0055, 0], [0.0055, 0.0012], [0, 0.0012]], L.steel, s > 0 ? X + 0.0018 : -X - 0.0030, [y, t * (Z - 0.019)], 6);
    }
    for (let i = 0; i < 9; i++) bar(k, [s * (X - 0.001), 0.022, -0.166 + i * 0.0385], [s * (X + 0.0018), 0.074, -0.142 + i * 0.0385], L.cast, 0.0012);
    bar(k, [s * (X - T + 0.0006), 0.012, -Z + T], [s * (X - T - 0.0008), 0.086, Z - T], L.primer, 0.0003); bar(k, [-X + T, 0.012, s * (Z - T + 0.0006)], [X - T, 0.146, s * (Z - T - 0.0008)], L.primer, 0.0003);
  }
  // The floor: the foot of the case painted on it. An empty dock says so to both seats, each reads the half that it sees.
  k.box([-X + T, 0.0106, -Z + T], [X - T, 0.0114, Z - T], L.primer2, 0.0002); k.box([-0.055, 0.0110, -0.23], [0.055, 0.0119, 0.23], L.petrol, 0.0002);
  for (const s of [-1, 1]) { k.mark(words('КЕЙСА НЕТ', 0.30, 0.046, '#24505f', '#ffd08a', {weight: 800}), 0.30, 0.046, [s * 0.0285, 0.0122, 0], 'y', undefined, -s * PI / 2); for (const t of [-1, 1]) bar(k, [s * 0.055, 0.0112, t * 0.23], [s * 0.030, 0.0122, t * 0.196], L.gum, 0.0002); }
  // The ears of the hook, on the driver's side: leaning forward it passes the bottle.
  for (const s of [-1, 1]) { bar(k, [HOOK + s * 0.0165, 0.138, -0.2535], [HOOK + s * 0.0235, 0.168, -0.2345], L.cast, 0.0025); k.x([[0, 0], [0.0055, 0], [0.0055, 0.002], [0, 0.002]], L.steel, HOOK + (s > 0 ? 0.0233 : -0.0253), [0.16, -0.243], 6); }
}
/** The hook that holds the case by its upper corner, at [−0.03, 0.16, −0.243] of the dock; zero on its axis, along x; it leans forward. */
export function dock_latch(k) {
  const side = [[-0.0062, -0.006], [0.0062, -0.006], [0.0072, 0.020], [0.0072, 0.176], [0.0100, 0.1905], [0.0420, 0.1905], [0.0420, 0.1955], [0.0360, 0.1995], [0.0020, 0.1995], [-0.0062, 0.190]];
  k.add(pull(side, 0.028, 0.002), L.cast, {r: [0, -PI / 2, 0]}); // drawn in z and y, as thick as x ±0.014
  k.x([[0, 0], [0.0085, 0], [0.0085, 0.030], [0, 0.030]], L.steel, -0.015, [0, 0], 18);
  k.box([-0.010, 0.186, 0.0100], [0.010, 0.1908, 0.0405], L.gum, 0.001); k.box([-0.0095, 0.030, 0.0066], [0.0095, 0.168, 0.0090], L.gum, 0.0008);
  k.box([-0.0085, 0.036, -0.0074], [0.0085, 0.160, -0.0056], L.steel, 0.0008);
}

/** One arm of the rack: zero in the middle of the weapon's place, [±0.22, 1.70, -0.33] of the rover; it hangs by its back post, the front stays free. */
export function rack_arm(k) {
  const bed = -0.030, W = 0.02, roof = 0.097; // the roof was measured over it at y 1.795, the list's 1.775 is the console beside it
  const hook = [[-0.128, bed - 0.016], [-0.112, bed - 0.0205], [0.100, bed - 0.0205], [0.147, bed + 0.010], [0.147, roof - 0.006], [0.134, roof - 0.006], [0.134, bed + 0.006], [0.126, bed - 0.004], [-0.128, bed - 0.004]];
  k.add(pull(hook, 0.030, 0.0025), L.cast, {r: [0, -PI / 2, 0]});
  k.box([-0.034, roof - 0.008, 0.112], [0.034, roof, 0.164], L.cast, 0.003); for (const s of [-1, 1]) k.add(cyl(0.0052, 0.0045, 0.001, 6), L.steel, {p: [s * 0.025, roof - 0.012, 0.138]});
  k.box([-W, bed - 0.0055, -0.122], [W, bed, 0.124], L.gum, 0.0025); k.box([-W, bed + 0.004, 0.128], [W, 0.036, 0.1345], L.gum, 0.0025);
  for (let i = 0; i < 9; i++) k.box([-W + 0.002, bed - 0.001, -0.108 + i * 0.026], [W - 0.002, bed + 0.0006, -0.096 + i * 0.026], L.foam, 0.0004);
  for (const s of [-1, 1]) bar(k, [s * 0.0165, bed - 0.0135, -0.1385], [s * W, bed + 0.0085, -0.120], L.cast, 0.0022); // the ears of the strap
}
/** The clamp at the front edge of an arm; zero on its axis, along x; shut it stands up, it falls forward. */
export function rack_strap(k) {
  const side = [[-0.0050, -0.004], [0.0050, -0.004], [0.0052, 0.0785], [0.0300, 0.0815], [0.0300, 0.0850], [-0.0010, 0.0850], [-0.0050, 0.0800]];
  k.add(pull(side, 0.026, 0.0012), L.gun, {r: [0, -PI / 2, 0]});
  k.x([[0, 0], [0.0058, 0], [0.0058, 0.032], [0, 0.032]], L.steel, -0.016, [0, 0], 16);
  k.box([-0.012, 0.010, 0.0044], [0.012, 0.076, 0.0078], L.gum, 0.0010); k.box([-0.009, 0.018, -0.0062], [0.009, 0.060, -0.0044], L.shell2, 0.0008);
}
