// How the control unit looks (nodes/computer.mjs is how it moves). It lies in
// the vehicle's own deck: the lid of the drum is a round hatch in its paint,
// beside it a dark panel with the window and the red button, a finger over the
// deck and no box on it. Drawn after the Greycat STV, whose units all sit under
// the bonnet, and the round hatches of the Anvil Spartan.
import {DEG, slab, plateOf, port, lathe, cyl, pull} from '../nodes/common.mjs';
import {L, tag} from './paint.mjs';

/** How steep the panel leans to the person, over the deck's own slope. */
export const SLOPE = 7 * DEG;
/** The panel's plate: its half width, and along the slope; how high its middle is. */
export const DESK = {w: 0.246, z0: -0.128, z1: 0.158, mid: 0.0285};
/** The ring round the drum's lid: it covers the cut in the deck. */
export function base(k) {
  k.add(lathe([[0.128, -0.05], [0.172, -0.05], [0.172, 0.008], [0.165, 0.016], [0.146, 0.020], [0.133, 0.020], [0.128, 0.016], [0.128, -0.05]], 60), L.body);
  k.add(lathe([[0.1285, 0.0165], [0.1300, 0.0215], [0.1350, 0.0215], [0.1370, 0.0195]], 60), L.iron); k.add(lathe([[0, 0], [0.13, 0], [0.13, 0.002], [0, 0.002]], 44), L.bore, {p: [0, -0.002, 0]});
  for (let i = 0; i < 10; i++) { const a = (i + 0.5) / 10 * Math.PI * 2; if (i === 2) continue; k.add(cyl(0.0048, 0.004, 0.001, 6), L.iron, {p: [0.153 * Math.cos(a), 0.0175, 0.153 * Math.sin(a)]}); }
}
/** The panel's body: a low wedge. */
export function desk(k) {
  const t = Math.tan(SLOPE), y = (z) => DESK.mid - (z - 0.015) * t;
  k.add(pull([[DESK.z0, -0.05], [DESK.z1, -0.05], [DESK.z1, y(DESK.z1) - 0.006], [DESK.z1 - 0.008, y(DESK.z1 - 0.008)], [DESK.z0 + 0.010, y(DESK.z0 + 0.010)], [DESK.z0, y(DESK.z0) - 0.008]], DESK.w, 0.004), L.body, {r: [0, -Math.PI / 2, 0]});
}
/** Its face, drawn upright: x to the right, y away from the person. */
export function top(k) {
  slab(k, plateOf(0.226, 0.262, 0.014), 0, 0.0025, L.black, 0.0008);
  k.z([[0.0225, 0], [0.0325, 0], [0.0325, 0.003], [0.0225, 0.003], [0.0225, 0]], L.yellow, 0.002, [0.07, -0.094], 40); k.z([[0.017, 0], [0.023, 0], [0.023, 0.009], [0.017, 0.009], [0.017, 0]], L.iron, 0.002, [0.07, -0.094], 32);
  tag(k, 'СТОП', 0.054, 0.0190, -0.004, -0.094, 0.0026); tag(k, 'БОРТОВОЙ БЛОК', 0.092, 0.0120, -0.052, -0.0545, 0.0026);
  k.box([-0.086, -0.0155, 0.0015], [0.086, 0.0215, 0.0034], L.ink, 0.0006);
  for (const [x, y] of [[-0.104, 0.122], [0.104, 0.122], [-0.104, -0.122], [0.104, -0.122]]) k.z([[0, 0], [0.0042, 0], [0.0042, 0.002], [0, 0.0028]], L.iron, 0.0022, [x, y], 6);
}
/** The frame of the window, with a small cowl against the sun. */
export function window(k) {
  slab(k, plateOf(0.188, 0.086, 0.009, 0, 0.076), 0.002, 0.0085, L.iron, 0.0015, [plateOf(0.166, 0.064, 0.004, 0, 0.078)]); k.box([-0.084, 0.045, 0.002], [0.084, 0.111, 0.0042], L.bore, 0.0003);
  k.box([-0.094, 0.1125, 0.004], [0.094, 0.1195, 0.0185], L.body, 0.002);
}
/** The core and the crown of the drum. */
export function core(k) {
  k.add(cyl(0.044, 0.15, 0.002, 34), L.gun); k.add(lathe([[0, -0.01], [0.106, -0.01], [0.112, -0.006], [0.112, 0.004], [0.108, 0.008], [0, 0.008]], 56), L.alloy);
  k.add(lathe([[0, 0.147], [0.11, 0.147], [0.113, 0.150], [0.113, 0.222], [0.110, 0.225], [0, 0.225]], 56), L.primer2); k.add(lathe([[0.1132, 0.151], [0.1145, 0.153], [0.1145, 0.157], [0.1132, 0.159]], 56), L.cast); k.add(lathe([[0.1132, 0.2135], [0.1142, 0.215], [0.1142, 0.218], [0.1132, 0.2195]], 56), L.cast);
  // The field of the sockets has the colour of the diagnostic case.
  { const c = new k.constructor(); for (let a = -36; a <= 36; a += 8) { const q = new k.constructor(); q.box([-0.0085, 0.1605, 0.110], [0.0085, 0.2115, 0.1132], L.petrol, 0.0002); q.all({r: [0, a * DEG, 0]}); c.take(q); } k.take(c); }
  for (const [a, b] of [[-22, false], [22, true]]) { const c = new k.constructor(); port(c, 0, 0.176, 0.1132, b, [0, 0.024]); c.all({r: [0, a * DEG, 0]}); k.take(c); }
  // Seats at the sides of the crown.
  for (const a of [-62, 62]) { const c = new k.constructor(); c.box([-0.026, 0.163, 0.106], [0.026, 0.215, 0.1155], L.cast, 0.002); c.box([-0.016, 0.172, 0.115], [0.016, 0.206, 0.1165], L.bore, 0.0005); c.all({r: [0, a * DEG, 0]}); k.take(c); }
}
/** The lid: a hatch in the vehicle's paint, a dark dish for the handle. */
export function lid(k) {
  k.add(lathe([[0, 0], [0.120, 0], [0.124, 0.004], [0.124, 0.011], [0.118, 0.0165], [0.090, 0.0175], [0.086, 0.0125], [0, 0.0125]], 60), L.coat);
  k.add(lathe([[0, 0.0120], [0.0855, 0.0120], [0.0855, 0.0130], [0, 0.0130]], 48), L.black);
  k.add(lathe([[0.1242, 0.0050], [0.1250, 0.0058], [0.1250, 0.0086], [0.1242, 0.0094]], 60), L.cyan);
  for (let i = 0; i < 3; i++) { const a = (i + 0.5) / 3 * Math.PI * 2; k.add(cyl(0.0040, 0.0025, 0.0008, 6), L.iron, {p: [0.104 * Math.cos(a), 0.0170, 0.104 * Math.sin(a)]}); }
}
/** The handle: lifted, then turned. */
export function tee(k) {
  k.add(cyl(0.0125, 0.05, 0.002, 24), L.alloy, {p: [0, -0.042, 0]}); k.box([-0.076, 0.002, -0.0110], [0.076, 0.0155, 0.0110], L.cast, 0.004);
  for (const s of [-1, 1]) k.box([s * 0.050 - 0.022, 0.0135, -0.0085], [s * 0.050 + 0.022, 0.0185, 0.0085], L.orange, 0.002);
  k.add(cyl(0.0165, 0.018, 0.003, 26), L.iron);
}
